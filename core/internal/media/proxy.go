package media

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
)

var imgSrcRe = regexp.MustCompile(`(?i)(<img\b[^>]*?\bsrc\s*=\s*["'])(https?://[^"']+)(["'])`)

// Proxy provides HMAC-signed anti-hotlink media proxying with a bounded disk LRU cache.
type Proxy struct {
	vault      *crypto.Vault
	publicURL  string
	cacheDir   string
	maxBytes   int64
	httpClient *http.Client
	mu         sync.Mutex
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
	return &Proxy{
		vault:     vault,
		publicURL: strings.TrimRight(publicURL, "/"),
		cacheDir:  cacheDir,
		maxBytes:  maxMB * 1024 * 1024,
		httpClient: &http.Client{
			Timeout: 20 * time.Second,
		},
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

	keyBytes := sha256.Sum256([]byte(mediaURL))
	key := hex.EncodeToString(keyBytes[:16])
	dataPath := filepath.Join(p.cacheDir, key+".bin")
	metaPath := filepath.Join(p.cacheDir, key+".json")

	// Try disk cache first.
	if metaRaw, err := os.ReadFile(metaPath); err == nil {
		var meta cacheMeta
		if json.Unmarshal(metaRaw, &meta) == nil {
			if body, err := os.ReadFile(dataPath); err == nil {
				now := time.Now()
				_ = os.Chtimes(dataPath, now, now)
				if meta.ContentType != "" {
					w.Header().Set("Content-Type", meta.ContentType)
				}
				w.Header().Set("Cache-Control", "public, max-age=86400")
				w.Header().Set("X-RSSBar-Cache", "HIT")
				_, _ = w.Write(body)
				return
			}
		}
	}

	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, mediaURL, nil)
	if err != nil {
		http.Error(w, "failed to create request", http.StatusBadGateway)
		return
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
	if referer != "" {
		req.Header.Set("Referer", referer)
	} else {
		req.Header.Set("Referer", u.Scheme+"://"+u.Host+"/")
	}
	req.Header.Set("Accept", "image/avif,image/webp,image/apng,image/*,*/*;q=0.8")

	resp, err := p.httpClient.Do(req)
	if err != nil {
		http.Error(w, "upstream media fetch failed", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		http.Error(w, fmt.Sprintf("upstream returned %d", resp.StatusCode), http.StatusBadGateway)
		return
	}

	// Cap single cached object at 10MB to protect small VPS disks.
	body, err := io.ReadAll(io.LimitReader(resp.Body, 10*1024*1024))
	if err != nil {
		http.Error(w, "read upstream media failed", http.StatusBadGateway)
		return
	}
	ct := resp.Header.Get("Content-Type")
	if ct == "" {
		ct = http.DetectContentType(body)
	}

	// Store in disk cache asynchronously/safely.
	go p.writeCache(dataPath, metaPath, body, cacheMeta{
		ContentType: ct,
		OriginalURL: mediaURL,
		CachedAt:    time.Now().Unix(),
	})

	w.Header().Set("Content-Type", ct)
	w.Header().Set("Cache-Control", "public, max-age=86400")
	w.Header().Set("X-RSSBar-Cache", "MISS")
	_, _ = w.Write(body)
}

func (p *Proxy) writeCache(dataPath, metaPath string, body []byte, meta cacheMeta) {
	p.mu.Lock()
	defer p.mu.Unlock()
	_ = os.WriteFile(dataPath, body, 0o644)
	if m, err := json.Marshal(meta); err == nil {
		_ = os.WriteFile(metaPath, m, 0o644)
	}
	p.evictIfNeeded()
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
