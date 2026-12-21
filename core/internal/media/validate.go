package media

import (
	"bytes"
	"context"
	"encoding/binary"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/netutil"
	"golang.org/x/net/html"
	"golang.org/x/net/html/atom"
)

const (
	maxImageProbeBytes       = 65536 // 64KB range probe keeps RAM & bandwidth minimal on 1C1G VPS
	maxImageProbeConcurrency = 6
	maxImageVerdictEntries   = 2048
	imageValidTTL            = 6 * time.Hour
	imageBadTTL              = 2 * time.Hour
	imageTransientBadTTL     = 3 * time.Minute
)

var (
	placeholderPathRe = regexp.MustCompile(`(?i)(?:^|[/._-])(?:` +
		`img[-_]?placeholder|image[-_]?placeholder|placeholder|` +
		`lazyload|lazy[-_]?load|lazy[-_]?img|` +
		`no[-_]?(?:image|img|photo|pic)|noimage|nophoto|nopic|` +
		`default[-_]?(?:cover|img|image|thumb|thumbnail|banner|pic|avatar|photo)` +
		`)(?:[/._-]|$)`)

	placeholderBasenameRe = regexp.MustCompile(`(?i)(?:^|/)(?:` +
		`blank|spacer|transparent|pixel|1x1|grey|gray|loading|loader|spinner|skeleton|dummy|fallback|empty|missing|broken|nopic|noimg` +
		`)(?:[-_]?(?:img|image|icon|pic|bg|cover|thumb|1x1|placeholder))?` +
		`\.(?:gif|png|jpe?g|webp|svg|bmp|ico)$`)

	ctrlSpaceRe = regexp.MustCompile(`[\x00-\x20]+`)
)

type imageVerdict struct {
	ok        bool
	reason    string
	expiresAt time.Time
}

// IsPlaceholderImageURL returns true for empty/data:/blob: URIs and known lazy-load placeholder/skeleton image URLs.
func IsPlaceholderImageURL(rawURL string) bool {
	cleaned := strings.TrimSpace(ctrlSpaceRe.ReplaceAllString(rawURL, ""))
	if cleaned == "" || cleaned == "#" {
		return true
	}
	low := strings.ToLower(cleaned)
	if !strings.HasPrefix(low, "http://") && !strings.HasPrefix(low, "https://") {
		return true
	}
	u, err := url.Parse(low)
	if err != nil || u.Host == "" {
		return true
	}
	path := u.Path
	if placeholderPathRe.MatchString(path) {
		return true
	}
	if placeholderBasenameRe.MatchString(path) {
		return true
	}
	return false
}

// InferImageMIME guesses an accurate image MIME type from a URL's path extension (defaulting to image/jpeg).
func InferImageMIME(rawURL string) string {
	u, err := url.Parse(strings.ToLower(strings.TrimSpace(rawURL)))
	p := strings.ToLower(rawURL)
	if err == nil && u.Path != "" {
		p = u.Path
	}
	switch {
	case strings.HasSuffix(p, ".png"):
		return "image/png"
	case strings.HasSuffix(p, ".webp"):
		return "image/webp"
	case strings.HasSuffix(p, ".gif"):
		return "image/gif"
	case strings.HasSuffix(p, ".avif"):
		return "image/avif"
	case strings.HasSuffix(p, ".svg"):
		return "image/svg+xml"
	default:
		return "image/jpeg"
	}
}

func isImageEnclosure(encURL, encType string) bool {
	if strings.TrimSpace(encURL) == "" {
		return false
	}
	ct := strings.ToLower(strings.TrimSpace(strings.Split(encType, ";")[0]))
	if strings.HasPrefix(ct, "image/") {
		return true
	}
	if ct != "" {
		return false
	}
	low := strings.ToLower(encURL)
	if u, err := url.Parse(low); err == nil && u.Path != "" {
		low = u.Path
	}
	for _, ext := range []string{".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".bmp", ".svg"} {
		if strings.HasSuffix(low, ext) {
			return true
		}
	}
	return false
}

func normImageKey(rawURL string) string {
	return strings.TrimRight(strings.TrimSpace(rawURL), "/")
}

// MarkOK records an image URL as verified & healthy in the bounded TTL cache.
func (p *Proxy) MarkOK(rawURL string) {
	if p == nil {
		return
	}
	p.setVerdict(rawURL, true, "ok", imageValidTTL)
}

// MarkBad records an image URL as broken/unrenderable/placeholder so RSS renders skip it automatically.
func (p *Proxy) MarkBad(rawURL, reason string, ttl time.Duration) {
	if p == nil {
		return
	}
	if ttl <= 0 {
		ttl = imageBadTTL
	}
	p.setVerdict(rawURL, false, reason, ttl)
}

// IsKnownBad reports whether rawURL is currently cached as failed/broken/blank (O(1), zero network).
func (p *Proxy) IsKnownBad(rawURL string) bool {
	if p == nil {
		return false
	}
	v, ok := p.lookupVerdict(rawURL)
	return ok && !v.ok
}

func (p *Proxy) lookupVerdict(rawURL string) (imageVerdict, bool) {
	key := normImageKey(rawURL)
	if key == "" {
		return imageVerdict{}, false
	}
	p.verdictMu.RLock()
	v, ok := p.verdicts[key]
	p.verdictMu.RUnlock()
	if !ok {
		return imageVerdict{}, false
	}
	if time.Now().After(v.expiresAt) {
		p.verdictMu.Lock()
		if cur, exists := p.verdicts[key]; exists && time.Now().After(cur.expiresAt) {
			delete(p.verdicts, key)
		}
		p.verdictMu.Unlock()
		return imageVerdict{}, false
	}
	return v, true
}

func (p *Proxy) setVerdict(rawURL string, ok bool, reason string, ttl time.Duration) {
	key := normImageKey(rawURL)
	if key == "" {
		return
	}
	now := time.Now()
	p.verdictMu.Lock()
	if len(p.verdicts) >= maxImageVerdictEntries {
		for k, v := range p.verdicts {
			if now.After(v.expiresAt) {
				delete(p.verdicts, k)
			}
		}
		// If still full, evict oldest ~25%
		if len(p.verdicts) >= maxImageVerdictEntries {
			removed := 0
			for k := range p.verdicts {
				delete(p.verdicts, k)
				removed++
				if removed >= maxImageVerdictEntries/4 {
					break
				}
			}
		}
	}
	p.verdicts[key] = imageVerdict{
		ok:        ok,
		reason:    reason,
		expiresAt: now.Add(ttl),
	}
	p.verdictMu.Unlock()
}

func (p *Proxy) hasValidCachedMedia(mediaURL string) bool {
	if p == nil || p.cacheDir == "" {
		return false
	}
	key := mediaCacheKey(mediaURL)
	metaPath := filepath.Join(p.cacheDir, key+".json")
	dataPath := filepath.Join(p.cacheDir, key+".bin")
	if _, err := os.Stat(metaPath); err != nil {
		return false
	}
	info, err := os.Stat(dataPath)
	return err == nil && !info.IsDir() && info.Size() >= 100
}

// ProbeImage verifies whether rawURL is a reachable, valid, non-tiny, non-blank renderable image.
// Uses bounded concurrency, a 64KB Range read, smart Referer headers, and an in-memory TTL cache.
func (p *Proxy) ProbeImage(ctx context.Context, rawURL, referer string) (bool, string) {
	rawURL = strings.TrimSpace(rawURL)
	if IsPlaceholderImageURL(rawURL) {
		return false, "placeholder_url"
	}
	if p == nil {
		return true, "no_proxy"
	}
	if v, ok := p.lookupVerdict(rawURL); ok {
		return v.ok, v.reason
	}
	if p.hasValidCachedMedia(rawURL) {
		p.MarkOK(rawURL)
		return true, "disk_cached"
	}
	if _, err := netutil.ValidateOutboundURL(rawURL, p.allowPrivateNet.Load()); err != nil {
		p.MarkBad(rawURL, "ssrf_blocked", imageBadTTL)
		return false, "ssrf_blocked"
	}

	select {
	case p.probeSem <- struct{}{}:
		defer func() { <-p.probeSem }()
	case <-ctx.Done():
		return true, "probe_skipped_ctx"
	}

	// Re-check cache after waiting on semaphore
	if v, ok := p.lookupVerdict(rawURL); ok {
		return v.ok, v.reason
	}

	probeCtx, cancel := context.WithTimeout(ctx, 4500*time.Millisecond)
	defer cancel()

	ok, reason, ttl := p.doProbeImageHTTP(probeCtx, rawURL, referer, true)
	if ok {
		p.MarkOK(rawURL)
	} else {
		p.MarkBad(rawURL, reason, ttl)
	}
	return ok, reason
}

func (p *Proxy) doProbeImageHTTP(ctx context.Context, rawURL, referer string, useRange bool) (bool, string, time.Duration) {
	u, err := url.Parse(rawURL)
	if err != nil {
		return false, "invalid_url", imageBadTTL
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return false, "request_error", imageBadTTL
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
	req.Header.Set("Accept", "image/avif,image/webp,image/apng,image/*,*/*;q=0.8")
	if smartRef := resolveSmartReferer(u.Hostname(), referer); smartRef != "" {
		req.Header.Set("Referer", smartRef)
	} else {
		req.Header.Set("Referer", u.Scheme+"://"+u.Host+"/")
	}
	if useRange {
		req.Header.Set("Range", "bytes=0-65535")
	}

	resp, err := p.httpClient.Do(req)
	if err != nil {
		if ctx.Err() != nil {
			return false, "timeout", imageTransientBadTTL
		}
		return false, "network_error", imageTransientBadTTL
	}
	defer resp.Body.Close()

	// Some origins reject Range requests with 416; retry once with plain GET (capped at 64KB).
	if resp.StatusCode == http.StatusRequestedRangeNotSatisfiable && useRange {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
		return p.doProbeImageHTTP(ctx, rawURL, referer, false)
	}

	if resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500 {
		return false, "upstream_transient", imageTransientBadTTL
	}
	if resp.StatusCode >= 400 {
		return false, "http_4xx", imageBadTTL
	}

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxImageProbeBytes+1))
	if err != nil && len(data) == 0 {
		return false, "read_error", imageTransientBadTTL
	}
	complete := len(data) <= maxImageProbeBytes
	if resp.StatusCode == http.StatusPartialContent {
		complete = isCompleteContentRange(resp.Header.Get("Content-Range"), len(data))
	}
	if len(data) > maxImageProbeBytes {
		data = data[:maxImageProbeBytes]
		complete = false
	}

	ct := strings.ToLower(strings.TrimSpace(strings.Split(resp.Header.Get("Content-Type"), ";")[0]))
	if bad, reason := inspectImagePayload(data, ct, complete); bad {
		return false, reason, imageBadTTL
	}
	return true, "ok", imageValidTTL
}

func isCompleteContentRange(hdr string, readLen int) bool {
	// Format: "bytes 0-6922/6923"
	slash := strings.LastIndex(hdr, "/")
	if slash < 0 {
		return false
	}
	total, err := strconv.Atoi(strings.TrimSpace(hdr[slash+1:]))
	if err != nil || total <= 0 {
		return false
	}
	return readLen >= total
}

// inspectImagePayload validates image MIME/magic bytes, checks against tiny 1x1 tracking pixels,
// and (when complete <= 64KB PNG/JPEG/GIF bytes are available) detects blank/solid-color placeholder images.
func inspectImagePayload(data []byte, declaredCT string, complete bool) (isBad bool, reason string) {
	if len(data) == 0 {
		return true, "empty_body"
	}
	kind := detectImageMagic(data, declaredCT)
	if kind == "" {
		return true, "not_image"
	}
	if kind == "svg" {
		if len(data) < 32 || !bytes.Contains(bytes.ToLower(data[:min(len(data), 1024)]), []byte("<svg")) {
			return true, "invalid_svg"
		}
		return false, ""
	}
	if complete && len(data) < 96 {
		return true, "too_small"
	}

	// Dimension checks for PNG/JPEG/GIF/WebP
	if w, h, ok := parseImageDimensions(data, kind); ok {
		if w <= 16 || h <= 16 || w*h <= 256 {
			return true, "tiny_pixel"
		}
	}

	// Blank / solid-color / transparent placeholder detection on complete small raster images (<= 64KB)
	if complete && (kind == "png" || kind == "jpeg" || kind == "gif") {
		if img, _, err := image.Decode(bytes.NewReader(data)); err == nil && img != nil {
			if isBlankSolidImage(img) {
				return true, "blank_placeholder"
			}
		}
	}
	return false, ""
}

func detectImageMagic(data []byte, declaredCT string) string {
	if len(data) >= 8 && bytes.Equal(data[:8], []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}) {
		return "png"
	}
	if len(data) >= 3 && data[0] == 0xff && data[1] == 0xd8 && data[2] == 0xff {
		return "jpeg"
	}
	if len(data) >= 6 && (bytes.HasPrefix(data, []byte("GIF87a")) || bytes.HasPrefix(data, []byte("GIF89a"))) {
		return "gif"
	}
	if len(data) >= 12 && bytes.Equal(data[:4], []byte("RIFF")) && bytes.Equal(data[8:12], []byte("WEBP")) {
		return "webp"
	}
	if len(data) >= 12 && bytes.Equal(data[4:8], []byte("ftyp")) {
		brand := string(data[8:12])
		if brand == "avif" || brand == "avis" || brand == "mif1" || brand == "heic" || brand == "heix" {
			return "avif"
		}
	}
	if len(data) >= 2 && data[0] == 'B' && data[1] == 'M' {
		return "bmp"
	}
	if len(data) >= 4 && data[0] == 0x00 && data[1] == 0x00 && data[2] == 0x01 && data[3] == 0x00 {
		return "ico"
	}
	trimmed := bytes.TrimSpace(data[:min(len(data), 512)])
	lowHead := bytes.ToLower(trimmed)
	if strings.Contains(declaredCT, "svg") || bytes.HasPrefix(lowHead, []byte("<svg")) ||
		(bytes.HasPrefix(lowHead, []byte("<?xml")) && bytes.Contains(lowHead, []byte("<svg"))) {
		return "svg"
	}
	return ""
}

func parseImageDimensions(data []byte, kind string) (int, int, bool) {
	switch kind {
	case "png", "jpeg", "gif":
		cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
		if err == nil && cfg.Width > 0 && cfg.Height > 0 {
			return cfg.Width, cfg.Height, true
		}
	case "webp":
		return parseWebPDimensions(data)
	}
	return 0, 0, false
}

func parseWebPDimensions(b []byte) (int, int, bool) {
	if len(b) < 30 || !bytes.Equal(b[:4], []byte("RIFF")) || !bytes.Equal(b[8:12], []byte("WEBP")) {
		return 0, 0, false
	}
	chunk := string(b[12:16])
	switch chunk {
	case "VP8 ":
		if len(b) >= 30 && b[23] == 0x9d && b[24] == 0x01 && b[25] == 0x2a {
			w := int(binary.LittleEndian.Uint16(b[26:28]) & 0x3fff)
			h := int(binary.LittleEndian.Uint16(b[28:30]) & 0x3fff)
			return w, h, w > 0 && h > 0
		}
	case "VP8L":
		if len(b) >= 25 && b[20] == 0x2f {
			bits := binary.LittleEndian.Uint32(b[21:25])
			w := int(bits&0x3fff) + 1
			h := int((bits>>14)&0x3fff) + 1
			return w, h, w > 0 && h > 0
		}
	case "VP8X":
		if len(b) >= 30 {
			w := int(b[24]) | int(b[25])<<8 | int(b[26])<<16 + 1
			h := int(b[27]) | int(b[28])<<8 | int(b[29])<<16 + 1
			return w, h, w > 0 && h > 0
		}
	}
	return 0, 0, false
}

// isBlankSolidImage detects transparent, solid-color, or nearly uniform gray skeleton placeholder images.
func isBlankSolidImage(img image.Image) bool {
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= 0 || h <= 0 {
		return true
	}
	stepX := max(1, w/16)
	stepY := max(1, h/16)

	var total, transparent int
	var sumLuma, sumLumaSq float64
	minR, minG, minB := 255, 255, 255
	maxR, maxG, maxB := 0, 0, 0

	for y := b.Min.Y; y < b.Max.Y; y += stepY {
		for x := b.Min.X; x < b.Max.X; x += stepX {
			r16, g16, b16, a16 := img.At(x, y).RGBA()
			total++
			a := int(a16 >> 8)
			if a < 8 {
				transparent++
				continue
			}
			r, g, bl := int(r16>>8), int(g16>>8), int(b16>>8)
			if r < minR {
				minR = r
			}
			if r > maxR {
				maxR = r
			}
			if g < minG {
				minG = g
			}
			if g > maxG {
				maxG = g
			}
			if bl < minB {
				minB = bl
			}
			if bl > maxB {
				maxB = bl
			}
			luma := 0.299*float64(r) + 0.587*float64(g) + 0.114*float64(bl)
			sumLuma += luma
			sumLumaSq += luma * luma
		}
	}
	if total == 0 {
		return true
	}
	if float64(transparent)/float64(total) >= 0.98 {
		return true
	}
	opaque := total - transparent
	if opaque <= 0 {
		return true
	}
	mean := sumLuma / float64(opaque)
	variance := (sumLumaSq / float64(opaque)) - (mean * mean)
	if variance < 0 {
		variance = 0
	}
	stddev := math.Sqrt(variance)
	maxRange := max(maxR-minR, max(maxG-minG, maxB-minB))
	// Real photos/illustrations/screenshots have rich variance; solid gray/white/black skeleton stubs have near-zero variance.
	return stddev < 3.5 && maxRange < 14
}

// ExtractHTMLImageURLs returns all unique http(s) <img src="..."> URLs in an HTML fragment.
func ExtractHTMLImageURLs(htmlStr string) []string {
	if htmlStr == "" || !strings.Contains(strings.ToLower(htmlStr), "<img") {
		return nil
	}
	ctxNode := &html.Node{Type: html.ElementNode, DataAtom: atom.Div, Data: "div"}
	nodes, err := html.ParseFragment(strings.NewReader(htmlStr), ctxNode)
	if err != nil {
		return nil
	}
	seen := make(map[string]struct{})
	var out []string
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode && n.DataAtom == atom.Img {
			for _, a := range n.Attr {
				if strings.EqualFold(a.Key, "src") {
					u := strings.TrimSpace(a.Val)
					if u != "" {
						nk := normImageKey(u)
						if _, dup := seen[nk]; !dup {
							seen[nk] = struct{}{}
							out = append(out, u)
						}
					}
					break
				}
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	for _, n := range nodes {
		walk(n)
	}
	return out
}

// RemoveBadImagesFromHTML parses an HTML fragment, deletes any <img> whose src is empty,
// a placeholder URL, or listed in badURLs, and collapses empty <figure>/<picture>/<a>/<p> wrappers.
func RemoveBadImagesFromHTML(htmlStr string, badURLs map[string]bool) string {
	if htmlStr == "" || !strings.Contains(strings.ToLower(htmlStr), "<img") {
		return htmlStr
	}
	ctxNode := &html.Node{Type: html.ElementNode, DataAtom: atom.Div, Data: "div"}
	nodes, err := html.ParseFragment(strings.NewReader(htmlStr), ctxNode)
	if err != nil {
		return htmlStr
	}
	root := &html.Node{Type: html.ElementNode, DataAtom: atom.Div, Data: "div"}
	for _, n := range nodes {
		root.AppendChild(n)
	}

	changed := false
	var imgs []*html.Node
	var findImgs func(*html.Node)
	findImgs = func(n *html.Node) {
		if n.Type == html.ElementNode && n.DataAtom == atom.Img {
			imgs = append(imgs, n)
			return
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			findImgs(c)
		}
	}
	findImgs(root)

	for _, img := range imgs {
		if img.Parent == nil {
			continue
		}
		src := ""
		for _, a := range img.Attr {
			if strings.EqualFold(a.Key, "src") {
				src = strings.TrimSpace(a.Val)
				break
			}
		}
		if src == "" || IsPlaceholderImageURL(src) || badURLs[normImageKey(src)] {
			parent := img.Parent
			parent.RemoveChild(img)
			pruneEmptyMediaAncestors(parent, root)
			changed = true
		}
	}
	if !changed {
		return htmlStr
	}

	var buf bytes.Buffer
	for c := root.FirstChild; c != nil; c = c.NextSibling {
		_ = html.Render(&buf, c)
	}
	return strings.TrimSpace(buf.String())
}

func pruneEmptyMediaAncestors(node, stopRoot *html.Node) {
	cur := node
	for hops := 0; hops < 3 && cur != nil && cur != stopRoot && cur.Parent != nil; hops++ {
		if cur.Type != html.ElementNode {
			break
		}
		switch cur.DataAtom {
		case atom.Picture, atom.Figure, atom.A, atom.P, atom.Span:
		default:
			return
		}
		if nodeHasMeaningfulContent(cur) {
			return
		}
		parent := cur.Parent
		parent.RemoveChild(cur)
		cur = parent
	}
}

func nodeHasMeaningfulContent(n *html.Node) bool {
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if c.Type == html.TextNode && strings.TrimSpace(c.Data) != "" {
			return true
		}
		if c.Type == html.ElementNode {
			switch c.DataAtom {
			case atom.Img, atom.Video, atom.Audio, atom.Iframe, atom.Table, atom.Pre, atom.Code, atom.Hr:
				return true
			}
			if nodeHasMeaningfulContent(c) {
				return true
			}
		}
	}
	return false
}

func detectBatchDuplicateImages(items []db.Item) map[string]bool {
	dups := make(map[string]bool)
	if len(items) < 3 {
		return dups
	}
	counts := make(map[string]int, len(items))
	withImg := 0
	for _, it := range items {
		u := strings.TrimSpace(it.ImageURL)
		if u != "" && !IsPlaceholderImageURL(u) {
			counts[normImageKey(u)]++
			withImg++
		}
	}
	if withImg < 3 {
		return dups
	}
	for nk, cnt := range counts {
		if cnt >= 3 && float64(cnt)/float64(withImg) >= 0.60 {
			dups[nk] = true
		}
	}
	return dups
}

// CleanItemsImagesStatic runs zero-network placeholder, batch-duplicate, and known-bad image pruning.
// Safe to run on every RSS/Atom/JSON Feed render and Online Reader query with < 1ms overhead.
func CleanItemsImagesStatic(items []db.Item, p *Proxy) []db.Item {
	if len(items) == 0 {
		return items
	}
	badURLs := detectBatchDuplicateImages(items)
	out := make([]db.Item, len(items))
	copy(out, items)

	// Mark any URLs already known to be dead from Proxy's TTL negative cache.
	if p != nil {
		for _, it := range out {
			if it.ImageURL != "" && p.IsKnownBad(it.ImageURL) {
				badURLs[normImageKey(it.ImageURL)] = true
			}
			if isImageEnclosure(it.EnclosureURL, it.EnclosureType) && p.IsKnownBad(it.EnclosureURL) {
				badURLs[normImageKey(it.EnclosureURL)] = true
			}
			for _, u := range ExtractHTMLImageURLs(it.ContentHTML) {
				if p.IsKnownBad(u) {
					badURLs[normImageKey(u)] = true
				}
			}
			if it.Summary != "" && it.Summary != it.ContentHTML {
				for _, u := range ExtractHTMLImageURLs(it.Summary) {
					if p.IsKnownBad(u) {
						badURLs[normImageKey(u)] = true
					}
				}
			}
		}
	}

	applyBadImageStrip(out, badURLs, false)
	return out
}

// CleanItemsImages inspects item images (static placeholder + batch duplicates + optional bounded live HTTP probe)
// and automatically strips unreachable, broken, non-image, tiny, or blank placeholder images so readers never display empty boxes.
func (p *Proxy) CleanItemsImages(ctx context.Context, items []db.Item, liveProbe bool) ([]db.Item, int) {
	return p.cleanItemsImagesSeeded(ctx, items, liveProbe, nil)
}

// CleanSubsetImages validates and strips images ONLY on subset (typically the not-yet-stored items of a poll)
// while still detecting batch-duplicate placeholder images (site logos reused on every entry) across the
// full upstream batch, so steady-state polls of unchanged feeds trigger zero live image probes.
func (p *Proxy) CleanSubsetImages(ctx context.Context, batch, subset []db.Item, liveProbe bool) ([]db.Item, int) {
	return p.cleanItemsImagesSeeded(ctx, subset, liveProbe, detectBatchDuplicateImages(batch))
}

// CleanSubsetImagesStatic is the zero-network counterpart of CleanSubsetImages (no media proxy configured).
func CleanSubsetImagesStatic(batch, subset []db.Item) []db.Item {
	if len(subset) == 0 {
		return subset
	}
	badURLs := detectBatchDuplicateImages(subset)
	for k := range detectBatchDuplicateImages(batch) {
		badURLs[k] = true
	}
	out := make([]db.Item, len(subset))
	copy(out, subset)
	applyBadImageStrip(out, badURLs, false)
	return out
}

func (p *Proxy) cleanItemsImagesSeeded(ctx context.Context, items []db.Item, liveProbe bool, seedBad map[string]bool) ([]db.Item, int) {
	if len(items) == 0 {
		return items, 0
	}
	out := make([]db.Item, len(items))
	copy(out, items)

	badURLs := detectBatchDuplicateImages(out)
	for k := range seedBad {
		badURLs[k] = true
	}

	type probeTarget struct {
		url     string
		referer string
	}
	targets := make([]probeTarget, 0, 16)
	seenTarget := make(map[string]bool)

	addCandidate := func(rawURL, ref string) {
		rawURL = strings.TrimSpace(rawURL)
		if rawURL == "" {
			return
		}
		nk := normImageKey(rawURL)
		if badURLs[nk] {
			return
		}
		if IsPlaceholderImageURL(rawURL) {
			badURLs[nk] = true
			return
		}
		if p != nil && p.IsKnownBad(rawURL) {
			badURLs[nk] = true
			return
		}
		if liveProbe && p != nil && !seenTarget[nk] && len(targets) < 36 {
			seenTarget[nk] = true
			targets = append(targets, probeTarget{url: rawURL, referer: ref})
		}
	}

	for _, it := range out {
		ref := it.CanonicalURL
		addCandidate(it.ImageURL, ref)
		if isImageEnclosure(it.EnclosureURL, it.EnclosureType) {
			addCandidate(it.EnclosureURL, ref)
		}
		for _, u := range ExtractHTMLImageURLs(it.ContentHTML) {
			addCandidate(u, ref)
		}
		if it.Summary != "" && it.Summary != it.ContentHTML {
			for _, u := range ExtractHTMLImageURLs(it.Summary) {
				addCandidate(u, ref)
			}
		}
	}

	if liveProbe && p != nil && len(targets) > 0 {
		batchCtx, cancel := context.WithTimeout(ctx, 6*time.Second)
		defer cancel()

		var mu sync.Mutex
		var wg sync.WaitGroup
		for _, tgt := range targets {
			t := tgt
			wg.Add(1)
			go func() {
				defer wg.Done()
				ok, _ := p.ProbeImage(batchCtx, t.url, t.referer)
				if !ok {
					mu.Lock()
					badURLs[normImageKey(t.url)] = true
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
	}

	removed := applyBadImageStrip(out, badURLs, true)
	return out, removed
}

func applyBadImageStrip(items []db.Item, badURLs map[string]bool, promoteHealthyFallback bool) int {
	removed := 0
	for i := range items {
		it := &items[i]
		if it.ImageURL != "" {
			if IsPlaceholderImageURL(it.ImageURL) || badURLs[normImageKey(it.ImageURL)] {
				it.ImageURL = ""
				removed++
			}
		}
		if isImageEnclosure(it.EnclosureURL, it.EnclosureType) {
			if IsPlaceholderImageURL(it.EnclosureURL) || badURLs[normImageKey(it.EnclosureURL)] {
				it.EnclosureURL = ""
				it.EnclosureType = ""
				removed++
			}
		}
		if it.ContentHTML != "" && strings.Contains(strings.ToLower(it.ContentHTML), "<img") {
			cleaned := RemoveBadImagesFromHTML(it.ContentHTML, badURLs)
			if cleaned != it.ContentHTML {
				it.ContentHTML = cleaned
				removed++
			}
		}
		if it.Summary != "" && strings.Contains(strings.ToLower(it.Summary), "<img") {
			cleaned := RemoveBadImagesFromHTML(it.Summary, badURLs)
			if cleaned != it.Summary {
				it.Summary = cleaned
			}
		}
		// If cover ImageURL was removed (or absent), optionally promote the first verified healthy <img> in body HTML
		if promoteHealthyFallback && it.ImageURL == "" && it.ContentHTML != "" {
			for _, u := range ExtractHTMLImageURLs(it.ContentHTML) {
				if !IsPlaceholderImageURL(u) && !badURLs[normImageKey(u)] {
					it.ImageURL = u
					break
				}
			}
		}
	}
	return removed
}
