package media

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/netutil"
)

const (
	maxSingleMediaBytes   = 10 * 1024 * 1024 // 10MB cap per media asset
	maxConcurrentMediaFet = 8                // cap simultaneous upstream downloads on 1C1G VPS
)

var imgSrcRe = regexp.MustCompile(`(?i)(<img\b[^>]*?\bsrc\s*=\s*["'])(https?://[^"']+)(["'])`)

type inflightFetch struct {
	done        chan struct{}
	contentType string
	statusCode  int
	errMsg      string
}

// Proxy provides HMAC-signed anti-hotlink media proxying with SSRF protection,
// singleflight deduplication, zero-copy streaming cache hits, atomic cache writes,
// strict XSS/MIME sandboxing, and a bounded disk LRU cache.
type Proxy struct {
	vault           *crypto.Vault
	publicURL       string
	cacheDir        string
	maxBytes        int64
	allowPrivateNet atomic.Bool
	httpClient      *http.Client
	fetchSem        chan struct{}
	inflightMu      sync.Mutex
	inflight        map[string]*inflightFetch
	verdictMu       sync.RWMutex
	verdicts        map[string]imageVerdict
	probeSem        chan struct{}
	writeCount      atomic.Uint64
	evictRunning    atomic.Bool
}

type cacheMeta struct {
	ContentType string `json:"content_type"`
	OriginalURL string `json:"original_url"`
	CachedAt    int64  `json:"cached_at"`
}

func NewProxy(vault *crypto.Vault, publicURL, cacheDir string, maxMB int64) *Proxy {
	if maxMB <= 0 {
		maxMB = 256
	}
	_ = os.MkdirAll(cacheDir, 0o755)
	p := &Proxy{
		vault:     vault,
		publicURL: strings.TrimRight(publicURL, "/"),
		cacheDir:  cacheDir,
		maxBytes:  maxMB * 1024 * 1024,
		fetchSem:  make(chan struct{}, maxConcurrentMediaFet),
		inflight:  make(map[string]*inflightFetch),
		verdicts:  make(map[string]imageVerdict),
		probeSem:  make(chan struct{}, maxImageProbeConcurrency),
	}
	dialer := &net.Dialer{Timeout: 10 * time.Second, KeepAlive: 30 * time.Second}
	p.httpClient = &http.Client{
		Timeout: 20 * time.Second,
		Transport: &http.Transport{
			DialContext:           netutil.SafeDialContext(p.allowPrivateNet.Load, dialer),
			MaxIdleConns:          16,
			IdleConnTimeout:       30 * time.Second,
			ResponseHeaderTimeout: 15 * time.Second,
		},
		CheckRedirect: netutil.SafeCheckRedirect(5, p.allowPrivateNet.Load),
	}
	return p
}

// SetAllowPrivateNet permits loopback/private upstream fetches (intended ONLY for local tests or explicit LAN opt-in).
func (p *Proxy) SetAllowPrivateNet(allow bool) {
	p.allowPrivateNet.Store(allow)
}

// resolveSmartReferer picks platform-required anti-hotlink Referer headers for walled-garden & publisher CDNs.
func resolveSmartReferer(host, fallback string) string {
	h := strings.ToLower(strings.TrimSpace(host))
	switch {
	case strings.HasSuffix(h, "qpic.cn") || strings.HasSuffix(h, "qlogo.cn") || strings.HasSuffix(h, "weixin.qq.com"):
		return "https://mp.weixin.qq.com/"
	case strings.HasSuffix(h, "xhscdn.com") || strings.HasSuffix(h, "xiaohongshu.com"):
		return "https://www.xiaohongshu.com/"
	case strings.HasSuffix(h, "zhimg.com") || strings.HasSuffix(h, "zhihu.com"):
		return "https://www.zhihu.com/"
	case strings.HasSuffix(h, "twimg.com"):
		return "https://x.com/"
	case strings.HasSuffix(h, "telesco.pe") || strings.HasSuffix(h, "telegram.org") || strings.HasSuffix(h, "cdn-telegram.org") || h == "t.me":
		return "https://t.me/"
	case strings.HasSuffix(h, "sinaimg.cn"):
		return "https://weibo.com/"
	case strings.HasSuffix(h, "sspai.com"):
		return "https://sspai.com/"
	case strings.HasSuffix(h, "36krcdn.com") || strings.HasSuffix(h, "36kr.com"):
		return "https://36kr.com/"
	case strings.HasSuffix(h, "doubanio.com"):
		return "https://www.douban.com/"
	case strings.HasSuffix(h, "hdslb.com"):
		return "https://www.bilibili.com/"
	case strings.HasSuffix(h, "jianshu.io"):
		return "https://www.jianshu.com/"
	default:
		return fallback
	}
}

func mediaCacheKey(mediaURL string) string {
	keyBytes := sha256.Sum256([]byte(mediaURL))
	return hex.EncodeToString(keyBytes[:16])
}

func isAllowedMediaMIME(ct string) bool {
	ct = strings.ToLower(strings.TrimSpace(strings.Split(ct, ";")[0]))
	if strings.HasPrefix(ct, "image/") || strings.HasPrefix(ct, "video/") || strings.HasPrefix(ct, "audio/") {
		return true
	}
	return ct == "application/octet-stream"
}

func setSafeMediaHeaders(w http.ResponseWriter, ct string) {
	w.Header().Set("Content-Type", ct)
	w.Header().Set("Cache-Control", "public, max-age=86400")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	// Strict sandbox CSP prevents any active script execution if an SVG/media file is opened directly.
	w.Header().Set("Content-Security-Policy", "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'")
	if strings.Contains(strings.ToLower(ct), "svg") {
		w.Header().Set("Content-Disposition", "attachment")
	}
}

// BuildProxyURL creates an HMAC-signed proxy URL for an image/media URL and optional referer.
func (p *Proxy) BuildProxyURL(mediaURL, referer string) string {
	mediaURL = strings.TrimSpace(mediaURL)
	if mediaURL == "" || strings.HasPrefix(mediaURL, p.publicURL+"/media/") {
		return mediaURL
	}
	u, err := url.Parse(mediaURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return mediaURL
	}
	payload := mediaURL + "|" + referer
	sig := p.vault.SignToken(payload)
	encURL := base64.RawURLEncoding.EncodeToString([]byte(mediaURL))
	encRef := base64.RawURLEncoding.EncodeToString([]byte(referer))
	return fmt.Sprintf("%s/media/%s?u=%s&r=%s", p.publicURL, sig, encURL, encRef)
}

// RewriteHTML rewrites external <img src="https://..."> URLs to HMAC-signed local proxy URLs.
func (p *Proxy) RewriteHTML(htmlStr, referer string) string {
	if htmlStr == "" {
		return htmlStr
	}
	return imgSrcRe.ReplaceAllStringFunc(htmlStr, func(m string) string {
		parts := imgSrcRe.FindStringSubmatch(m)
		if len(parts) != 4 {
			return m
		}
		proxied := p.BuildProxyURL(parts[2], referer)
		return parts[1] + proxied + parts[3]
	})
}

// ServeHTTP handles GET /media/{sig}?u=<base64url>&r=<base64ref>.
func (p *Proxy) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	sig := strings.TrimPrefix(r.URL.Path, "/media/")
	encURL := r.URL.Query().Get("u")
	encRef := r.URL.Query().Get("r")
	if sig == "" || encURL == "" {
		http.Error(w, "invalid media proxy request", http.StatusBadRequest)
		return
	}
	rawURLBytes, err := base64.RawURLEncoding.DecodeString(encURL)
	if err != nil {
		http.Error(w, "invalid media url encoding", http.StatusBadRequest)
		return
	}
	rawRefBytes, _ := base64.RawURLEncoding.DecodeString(encRef)
	mediaURL := string(rawURLBytes)
	referer := string(rawRefBytes)

	if !p.vault.VerifyToken(mediaURL+"|"+referer, sig) {
		http.Error(w, "invalid media signature", http.StatusForbidden)
		return
	}

	u, err := url.Parse(mediaURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		http.Error(w, "unsupported media url", http.StatusBadRequest)
		return
	}

	key := mediaCacheKey(mediaURL)
	dataPath := filepath.Join(p.cacheDir, key+".bin")
	metaPath := filepath.Join(p.cacheDir, key+".json")

	// Try zero-copy disk cache first (no 10MB heap allocation per request).
	if p.serveCachedFile(w, r, dataPath, metaPath, "HIT") {
		return
	}

	// Singleflight deduplication per cache key so thundering herds fetch upstream only once.
	p.inflightMu.Lock()
	call, exists := p.inflight[key]
	if !exists {
		call = &inflightFetch{done: make(chan struct{})}
		p.inflight[key] = call
	}
	p.inflightMu.Unlock()

	if exists {
		select {
		case <-call.done:
		case <-r.Context().Done():
			http.Error(w, "request cancelled", http.StatusGatewayTimeout)
			return
		}
		if call.statusCode != http.StatusOK {
			http.Error(w, call.errMsg, call.statusCode)
			return
		}
		if p.serveCachedFile(w, r, dataPath, metaPath, "HIT") {
			return
		}
		http.Error(w, "cached media unavailable", http.StatusBadGateway)
		return
	}

	defer func() {
		close(call.done)
		p.inflightMu.Lock()
		delete(p.inflight, key)
		p.inflightMu.Unlock()
	}()

	// Re-check cache after acquiring singleflight leadership.
	if p.serveCachedFile(w, r, dataPath, metaPath, "HIT") {
		call.statusCode = http.StatusOK
		return
	}

	// Bound concurrent upstream downloads to prevent memory spikes on 1C1G VPS.
	select {
	case p.fetchSem <- struct{}{}:
		defer func() { <-p.fetchSem }()
	case <-r.Context().Done():
		call.statusCode = http.StatusGatewayTimeout
		call.errMsg = "media fetch queue timeout"
		http.Error(w, call.errMsg, call.statusCode)
		return
	}

	fetchCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(fetchCtx, http.MethodGet, mediaURL, nil)
	if err != nil {
		call.statusCode = http.StatusBadGateway
		call.errMsg = "failed to create request"
		http.Error(w, call.errMsg, call.statusCode)
		return
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
	if smartRef := resolveSmartReferer(u.Hostname(), referer); smartRef != "" {
		req.Header.Set("Referer", smartRef)
	} else {
		req.Header.Set("Referer", u.Scheme+"://"+u.Host+"/")
	}
	req.Header.Set("Accept", "image/avif,image/webp,image/apng,image/*,*/*;q=0.8")

	resp, err := p.httpClient.Do(req)
	if err != nil {
		if errors.Is(err, netutil.ErrBlockedSSRF) || strings.Contains(err.Error(), "blocked SSRF") {
			call.statusCode = http.StatusForbidden
			call.errMsg = "blocked unsafe media target"
			p.MarkBad(mediaURL, "ssrf_blocked", imageBadTTL)
		} else {
			call.statusCode = http.StatusBadGateway
			call.errMsg = "upstream media fetch failed"
			p.MarkBad(mediaURL, "network_error", imageTransientBadTTL)
		}
		http.Error(w, call.errMsg, call.statusCode)
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		call.statusCode = http.StatusBadGateway
		call.errMsg = fmt.Sprintf("upstream returned %d", resp.StatusCode)
		if resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500 {
			p.MarkBad(mediaURL, "upstream_transient", imageTransientBadTTL)
		} else {
			p.MarkBad(mediaURL, "http_4xx", imageBadTTL)
		}
		http.Error(w, call.errMsg, call.statusCode)
		return
	}
	if resp.ContentLength > maxSingleMediaBytes {
		call.statusCode = http.StatusRequestEntityTooLarge
		call.errMsg = "upstream media exceeds 10MB size limit"
		http.Error(w, call.errMsg, call.statusCode)
		return
	}

	// Read up to maxSingleMediaBytes+1 so oversized streams are rejected cleanly instead of truncated.
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxSingleMediaBytes+1))
	if err != nil {
		call.statusCode = http.StatusBadGateway
		call.errMsg = "read upstream media failed"
		http.Error(w, call.errMsg, call.statusCode)
		return
	}
	if int64(len(body)) > maxSingleMediaBytes {
		call.statusCode = http.StatusRequestEntityTooLarge
		call.errMsg = "upstream media exceeds 10MB size limit"
		http.Error(w, call.errMsg, call.statusCode)
		return
	}
	ct := resp.Header.Get("Content-Type")
	if ct == "" {
		ct = http.DetectContentType(body)
	}
	if !isAllowedMediaMIME(ct) {
		call.statusCode = http.StatusUnsupportedMediaType
		call.errMsg = "disallowed upstream media content-type"
		p.MarkBad(mediaURL, "not_image", imageBadTTL)
		http.Error(w, call.errMsg, call.statusCode)
		return
	}
	lowCT := strings.ToLower(strings.TrimSpace(strings.Split(ct, ";")[0]))
	if strings.HasPrefix(lowCT, "image/") && len(body) <= maxImageProbeBytes {
		if bad, reason := inspectImagePayload(body, lowCT, true); bad {
			call.statusCode = http.StatusUnprocessableEntity
			call.errMsg = "skipped blank or invalid upstream image"
			p.MarkBad(mediaURL, reason, imageBadTTL)
			http.Error(w, call.errMsg, call.statusCode)
			return
		}
	}

	p.writeCacheAtomic(dataPath, metaPath, body, cacheMeta{
		ContentType: ct,
		OriginalURL: mediaURL,
		CachedAt:    time.Now().Unix(),
	})
	p.MarkOK(mediaURL)
	call.statusCode = http.StatusOK
	call.contentType = ct

	setSafeMediaHeaders(w, ct)
	w.Header().Set("X-RSSBar-Cache", "MISS")
	_, _ = w.Write(body)
}

func (p *Proxy) serveCachedFile(w http.ResponseWriter, r *http.Request, dataPath, metaPath, cacheHeader string) bool {
	metaRaw, err := os.ReadFile(metaPath)
	if err != nil {
		return false
	}
	var meta cacheMeta
	if json.Unmarshal(metaRaw, &meta) != nil || !isAllowedMediaMIME(meta.ContentType) {
		return false
	}
	f, err := os.Open(dataPath)
	if err != nil {
		return false
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || info.IsDir() {
		return false
	}
	now := time.Now()
	if now.Sub(info.ModTime()) > 5*time.Minute {
		_ = os.Chtimes(dataPath, now, now)
	}
	setSafeMediaHeaders(w, meta.ContentType)
	w.Header().Set("X-RSSBar-Cache", cacheHeader)
	http.ServeContent(w, r, "", info.ModTime(), f)
	return true
}

func writeFileAtomic(targetPath string, data []byte) error {
	dir := filepath.Dir(targetPath)
	tmp, err := os.CreateTemp(dir, ".rssbar-media-*")
	if err != nil {
		return err
	}
	tmpPath := tmp.Name()
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		_ = os.Remove(tmpPath)
		return err
	}
	if err := tmp.Close(); err != nil {
		_ = os.Remove(tmpPath)
		return err
	}
	_ = os.Chmod(tmpPath, 0o644)
	if err := os.Rename(tmpPath, targetPath); err != nil {
		_ = os.Remove(tmpPath)
		return err
	}
	return nil
}

func (p *Proxy) writeCacheAtomic(dataPath, metaPath string, body []byte, meta cacheMeta) {
	// Always commit .bin before .json so concurrent readers never observe partial cache files.
	if err := writeFileAtomic(dataPath, body); err != nil {
		return
	}
	if m, err := json.Marshal(meta); err == nil {
		_ = writeFileAtomic(metaPath, m)
	}
	// Run cache eviction asynchronously every 16 writes (or when low cache cap is configured).
	if p.writeCount.Add(1)%16 == 0 || p.maxBytes <= 16*1024*1024 {
		if p.evictRunning.CompareAndSwap(false, true) {
			go func() {
				defer p.evictRunning.Store(false)
				p.evictIfNeeded()
			}()
		}
	}
}

func (p *Proxy) evictIfNeeded() {
	entries, err := os.ReadDir(p.cacheDir)
	if err != nil {
		return
	}
	type fileEntry struct {
		path    string
		size    int64
		modTime time.Time
	}
	var files []fileEntry
	var total int64
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".bin") {
			continue
		}
		info, err := e.Info()
		if err != nil {
			continue
		}
		total += info.Size()
		files = append(files, fileEntry{
			path:    filepath.Join(p.cacheDir, e.Name()),
			size:    info.Size(),
			modTime: info.ModTime(),
		})
	}
	if total <= p.maxBytes {
		return
	}
	sort.Slice(files, func(i, j int) bool {
		return files[i].modTime.Before(files[j].modTime)
	})
	target := int64(float64(p.maxBytes) * 0.8)
	for _, f := range files {
		if total <= target {
			break
		}
		_ = os.Remove(f.path)
		_ = os.Remove(strings.TrimSuffix(f.path, ".bin") + ".json")
		total -= f.size
	}
}
