package netutil

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// ErrBlockedSSRF is returned whenever an outbound request attempts to reach a loopback,
// private, link-local, cloud metadata, or otherwise unsafe network address.
var ErrBlockedSSRF = errors.New("blocked SSRF target address")

var sensitiveHeaders = []string{
	"Cookie",
	"Authorization",
	"Proxy-Authorization",
	"X-Api-Key",
	"Ocp-Apim-Subscription-Key",
	"X-Goog-Api-Key",
}

// IsBlockedIP reports whether ip belongs to loopback, RFC1918/ULA private ranges,
// link-local / cloud metadata (169.254.0.0/16, fe80::/10), CGNAT (100.64.0.0/10),
// multicast, unspecified, or reserved internal address space.
func IsBlockedIP(ip net.IP) bool {
	if ip == nil {
		return true
	}
	if ip4 := ip.To4(); ip4 != nil {
		ip = ip4
		// 0.0.0.0/8 ("this network")
		if ip4[0] == 0 {
			return true
		}
		// 169.254.0.0/16 (link-local + AWS/GCP/Azure metadata 169.254.169.254)
		if ip4[0] == 169 && ip4[1] == 254 {
			return true
		}
		// 100.64.0.0/10 (Carrier-Grade NAT / Tailscale internal space)
		if ip4[0] == 100 && ip4[1] >= 64 && ip4[1] <= 127 {
			return true
		}
		// 198.18.0.0/15 (benchmarking)
		if ip4[0] == 198 && (ip4[1] == 18 || ip4[1] == 19) {
			return true
		}
	}
	if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() || ip.IsInterfaceLocalMulticast() ||
		ip.IsMulticast() || ip.IsUnspecified() {
		return true
	}
	return false
}

// IsBlockedHostname checks static internal hostnames before DNS lookup.
func IsBlockedHostname(host string) bool {
	h := strings.ToLower(strings.Trim(strings.TrimSpace(host), "."))
	if h == "" {
		return true
	}
	if h == "localhost" || strings.HasSuffix(h, ".localhost") ||
		strings.HasSuffix(h, ".local") || strings.HasSuffix(h, ".internal") ||
		h == "metadata.google.internal" || h == "metadata" {
		return true
	}
	if ip := net.ParseIP(h); ip != nil {
		return IsBlockedIP(ip)
	}
	return false
}

// ValidateOutboundURL ensures rawURL uses http(s) and does not point to an obvious private/internal host.
func ValidateOutboundURL(rawURL string, allowPrivate bool) (*url.URL, error) {
	u, err := url.Parse(strings.TrimSpace(rawURL))
	if err != nil {
		return nil, fmt.Errorf("invalid URL: %w", err)
	}
	scheme := strings.ToLower(u.Scheme)
	if scheme != "http" && scheme != "https" {
		return nil, fmt.Errorf("unsupported URL scheme %q", u.Scheme)
	}
	host := u.Hostname()
	if host == "" {
		return nil, errors.New("missing URL host")
	}
	if !allowPrivate && IsBlockedHostname(host) {
		return nil, fmt.Errorf("%w: %s", ErrBlockedSSRF, host)
	}
	return u, nil
}

// SameOrigin returns true when two URLs share the same scheme and normalized host:port.
func SameOrigin(a, b *url.URL) bool {
	if a == nil || b == nil {
		return false
	}
	if !strings.EqualFold(a.Scheme, b.Scheme) {
		return false
	}
	return normalizeHostPort(a) == normalizeHostPort(b)
}

func normalizeHostPort(u *url.URL) string {
	host := strings.ToLower(u.Hostname())
	port := u.Port()
	if port == "" {
		if strings.EqualFold(u.Scheme, "https") {
			port = "443"
		} else if strings.EqualFold(u.Scheme, "http") {
			port = "80"
		}
	}
	return host + ":" + port
}

// StripSensitiveHeaders removes authentication and cookie headers from a map (case-insensitively).
func StripSensitiveHeadersMap(headers map[string]string) map[string]string {
	if len(headers) == 0 {
		return nil
	}
	out := make(map[string]string, len(headers))
	for k, v := range headers {
		drop := false
		for _, s := range sensitiveHeaders {
			if strings.EqualFold(k, s) {
				drop = true
				break
			}
		}
		if !drop {
			out[k] = v
		}
	}
	return out
}

// SafeDialContext resolves DNS and verifies every returned IP against IsBlockedIP before dialing
// the verified IP directly (preventing DNS rebinding / TOCTOU SSRF bypasses).
func SafeDialContext(allowPrivate func() bool, dialer *net.Dialer) func(ctx context.Context, network, addr string) (net.Conn, error) {
	if dialer == nil {
		dialer = &net.Dialer{Timeout: 8 * time.Second, KeepAlive: 30 * time.Second}
	}
	return func(ctx context.Context, network, addr string) (net.Conn, error) {
		if allowPrivate != nil && allowPrivate() {
			return dialer.DialContext(ctx, network, addr)
		}
		host, port, err := net.SplitHostPort(addr)
		if err != nil {
			return nil, err
		}
		if IsBlockedHostname(host) {
			return nil, fmt.Errorf("%w: %s", ErrBlockedSSRF, host)
		}
		if ip := net.ParseIP(host); ip != nil {
			if IsBlockedIP(ip) {
				return nil, fmt.Errorf("%w: %s", ErrBlockedSSRF, ip.String())
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(ip.String(), port))
		}
		ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
		if err != nil {
			return nil, err
		}
		if len(ips) == 0 {
			return nil, fmt.Errorf("no IP resolved for host %s", host)
		}
		// Reject if ANY resolved record points to a private/loopback/metadata IP.
		for _, ipAddr := range ips {
			if IsBlockedIP(ipAddr.IP) {
				return nil, fmt.Errorf("%w: IP %s for host %s", ErrBlockedSSRF, ipAddr.IP.String(), host)
			}
		}
		var lastErr error
		for _, ipAddr := range ips {
			conn, dialErr := dialer.DialContext(ctx, network, net.JoinHostPort(ipAddr.IP.String(), port))
			if dialErr == nil {
				return conn, nil
			}
			lastErr = dialErr
		}
		return nil, lastErr
	}
}

// SafeCheckRedirect enforces redirect hop limits, http(s)-only schemes, SSRF hostname/IP checks,
// and strips Cookie/Authorization headers whenever redirecting across origins.
func SafeCheckRedirect(maxHops int, allowPrivate func() bool) func(req *http.Request, via []*http.Request) error {
	if maxHops <= 0 {
		maxHops = 5
	}
	return func(req *http.Request, via []*http.Request) error {
		if len(via) >= maxHops {
			return fmt.Errorf("stopped after %d redirects", maxHops)
		}
		allowPriv := allowPrivate != nil && allowPrivate()
		if _, err := ValidateOutboundURL(req.URL.String(), allowPriv); err != nil {
			return err
		}
		if len(via) > 0 && !SameOrigin(via[0].URL, req.URL) {
			for _, h := range sensitiveHeaders {
				req.Header.Del(h)
			}
		}
		return nil
	}
}
