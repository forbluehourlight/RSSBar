package translate

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode"

	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/netutil"
	xnethtml "golang.org/x/net/html"
	"golang.org/x/net/html/atom"
)

const (
	maxBlocksPerArticle = 24
	maxRunesPerArticle  = 12000
	googleFreeSep       = "\n[[[RSSBAR_TR_SEP]]]\n"
)

// BatchResult reports the outcome of translating a source's items.
type BatchResult struct {
	Translated int      `json:"translated"`
	Skipped    int      `json:"skipped"`
	Failed     int      `json:"failed"`
	Provider   string   `json:"provider"`
	TargetLang string   `json:"target_lang"`
	Errors     []string `json:"errors,omitempty"`
}

// TestResult reports a live connectivity test for a translator profile.
type TestResult struct {
	OK         bool   `json:"ok"`
	SampleIn   string `json:"sample_in"`
	SampleOut  string `json:"sample_out"`
	LatencyMs  int64  `json:"latency_ms"`
	Error      string `json:"error,omitempty"`
	Provider   string `json:"provider"`
	TargetLang string `json:"target_lang"`
}

// Service orchestrates encrypted translator credential decryption, multi-provider API calls,
// HTML-preserving paragraph translation, and per-source caching in SQLite.
type Service struct {
	store        *db.Store
	vault        *crypto.Vault
	httpClient   *http.Client
	allowPrivate atomic.Bool
}

func New(store *db.Store, vault *crypto.Vault) *Service {
	svc := &Service{
		store: store,
		vault: vault,
	}
	dialer := &net.Dialer{Timeout: 10 * time.Second, KeepAlive: 30 * time.Second}
	svc.httpClient = &http.Client{
		Timeout: 45 * time.Second,
		Transport: &http.Transport{
			DialContext:         netutil.SafeDialContext(svc.allowPrivate.Load, dialer),
			MaxIdleConns:        32,
			MaxIdleConnsPerHost: 16,
			IdleConnTimeout:     90 * time.Second,
		},
		CheckRedirect: netutil.SafeCheckRedirect(3, svc.allowPrivate.Load),
	}
	return svc
}

// SetAllowPrivateNet permits local/LAN endpoints (e.g. local Ollama or unit tests).
func (s *Service) SetAllowPrivateNet(allow bool) {
	if s != nil {
		s.allowPrivate.Store(allow)
	}
}

// MaskAPIKey creates a safe display hint without leaking the secret key.
func MaskAPIKey(key string) string {
	k := strings.TrimSpace(key)
	if k == "" {
		return ""
	}
	r := []rune(k)
	if len(r) <= 8 {
		return "****"
	}
	return string(r[:4]) + "..." + string(r[len(r)-4:])
}

// EncryptSecret encrypts API credentials using AES-256-GCM via Vault.
func (s *Service) EncryptSecret(sec db.TranslatorSecret) (string, string, error) {
	sec.APIKey = strings.TrimSpace(sec.APIKey)
	sec.Region = strings.TrimSpace(sec.Region)
	if sec.APIKey == "" && sec.Region == "" {
		return "", "", nil
	}
	raw, err := json.Marshal(sec)
	if err != nil {
		return "", "", err
	}
	enc, err := s.vault.Encrypt(raw)
	if err != nil {
		return "", "", err
	}
	return enc, MaskAPIKey(sec.APIKey), nil
}

// DecryptSecret decrypts stored Translator.EncryptedSecret in memory.
func (s *Service) DecryptSecret(encrypted string) (db.TranslatorSecret, error) {
	var sec db.TranslatorSecret
	if strings.TrimSpace(encrypted) == "" {
		return sec, nil
	}
	plain, err := s.vault.Decrypt(encrypted)
	if err != nil {
		return sec, err
	}
	if err := json.Unmarshal(plain, &sec); err != nil {
		return sec, err
	}
	return sec, nil
}

// TestTranslator executes a live translation probe against the provided configuration.
func (s *Service) TestTranslator(ctx context.Context, tr *db.Translator, sec db.TranslatorSecret, sampleText, targetLang string) TestResult {
	start := time.Now()
	if strings.TrimSpace(sampleText) == "" {
		sampleText = "RSSBar turns any website into a clean, fast RSS feed."
	}
	if strings.TrimSpace(targetLang) == "" {
		targetLang = tr.DefaultTargetLang
	}
	if strings.TrimSpace(targetLang) == "" {
		targetLang = "zh-CN"
	}
	out, err := s.TranslateBatch(ctx, tr, sec, []string{sampleText}, targetLang)
	lat := time.Since(start).Milliseconds()
	if err != nil {
		return TestResult{
			OK:         false,
			SampleIn:   sampleText,
			LatencyMs:  lat,
			Error:      err.Error(),
			Provider:   tr.Provider,
			TargetLang: targetLang,
		}
	}
	translated := ""
	if len(out) > 0 {
		translated = strings.TrimSpace(out[0])
	}
	if translated == "" {
		return TestResult{
			OK:         false,
			SampleIn:   sampleText,
			LatencyMs:  lat,
			Error:      "translation provider returned empty text",
			Provider:   tr.Provider,
			TargetLang: targetLang,
		}
	}
	return TestResult{
		OK:         true,
		SampleIn:   sampleText,
		SampleOut:  translated,
		LatencyMs:  lat,
		Provider:   tr.Provider,
		TargetLang: targetLang,
	}
}

// TranslateSourceItems translates recent items for a specific source according to its SourceTranslation settings.
// When force is false, items already cached for target_lang are skipped (zero duplicate API spend).
func (s *Service) TranslateSourceItems(ctx context.Context, sourceID string, limit int, force bool) (*BatchResult, error) {
	cfg, err := s.store.GetSourceTranslation(ctx, sourceID)
	if err != nil {
		return nil, err
	}
	if cfg == nil || !cfg.Enabled {
		return &BatchResult{}, nil
	}
	tr, sec, err := s.resolveTranslator(ctx, cfg.TranslatorID)
	if err != nil {
		return nil, err
	}
	targetLang := strings.TrimSpace(cfg.TargetLang)
	if targetLang == "" {
		targetLang = tr.DefaultTargetLang
	}
	if targetLang == "" {
		targetLang = "zh-CN"
	}
	if limit <= 0 || limit > 30 {
		limit = 15
	}

	var items []db.Item
	if force {
		items, err = s.store.ListItemsBySource(ctx, sourceID, limit)
	} else {
		items, err = s.store.ListUntranslatedItemsForBody(ctx, sourceID, targetLang, cfg.TranslateBody, limit)
	}
	if err != nil {
		return nil, err
	}
	res := &BatchResult{
		Provider:   tr.Name,
		TargetLang: targetLang,
	}
	if len(items) == 0 {
		return res, nil
	}

	sem := make(chan struct{}, 3)
	var mu sync.Mutex
	var wg sync.WaitGroup

	for _, item := range items {
		it := item
		wg.Add(1)
		go func() {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				return
			}
			itemCtx, cancel := context.WithTimeout(ctx, 35*time.Second)
			defer cancel()

			trItem, skipped, trErr := s.translateSingleItem(itemCtx, tr, sec, &it, targetLang, cfg.TranslateBody)
			mu.Lock()
			defer mu.Unlock()
			if trErr != nil {
				res.Failed++
				if len(res.Errors) < 5 {
					res.Errors = append(res.Errors, trErr.Error())
				}
				return
			}
			if skipped {
				res.Skipped++
				return
			}
			if err := s.store.UpsertItemTranslation(ctx, trItem); err != nil {
				res.Failed++
				if len(res.Errors) < 5 {
					res.Errors = append(res.Errors, err.Error())
				}
				return
			}
			res.Translated++
		}()
	}
	wg.Wait()
	return res, nil
}

// TranslateNewItemsForSource is called asynchronously/inline by the Scheduler or Push Ingest
// right after new items are saved, bounded to a short timeout so fetching is never stalled.
func (s *Service) TranslateNewItemsForSource(ctx context.Context, sourceID string, maxItems int) {
	if s == nil || s.store == nil || sourceID == "" {
		return
	}
	cfg, err := s.store.GetSourceTranslation(ctx, sourceID)
	if err != nil || cfg == nil || !cfg.Enabled {
		return
	}
	if maxItems <= 0 {
		maxItems = 8
	}
	trCtx, cancel := context.WithTimeout(ctx, 25*time.Second)
	defer cancel()
	_, _ = s.TranslateSourceItems(trCtx, sourceID, maxItems, false)
}

func (s *Service) resolveTranslator(ctx context.Context, translatorID string) (*db.Translator, db.TranslatorSecret, error) {
	var tr *db.Translator
	var err error
	if strings.TrimSpace(translatorID) != "" {
		tr, err = s.store.GetTranslator(ctx, translatorID)
		if err != nil {
			return nil, db.TranslatorSecret{}, err
		}
	}
	if tr == nil {
		tr, err = s.store.GetDefaultTranslator(ctx)
		if err != nil {
			return nil, db.TranslatorSecret{}, err
		}
	}
	if tr == nil {
		return nil, db.TranslatorSecret{}, errors.New("未配置翻译引擎，请先在「智能翻译」中导入大模型或机翻 API")
	}
	sec, err := s.DecryptSecret(tr.EncryptedSecret)
	if err != nil {
		return nil, db.TranslatorSecret{}, fmt.Errorf("decrypt translator secret: %w", err)
	}
	return tr, sec, nil
}

func (s *Service) translateSingleItem(
	ctx context.Context,
	tr *db.Translator,
	sec db.TranslatorSecret,
	item *db.Item,
	targetLang string,
	translateBody bool,
) (*db.ItemTranslation, bool, error) {
	title := strings.TrimSpace(item.Title)
	summary := strings.TrimSpace(item.Summary)
	bodyHTML := strings.TrimSpace(item.ContentHTML)
	if bodyHTML == "" && summary != "" {
		bodyHTML = "<p>" + html.EscapeString(summary) + "</p>"
	}

	// Smart skip: if title AND summary/body are already in the target language, cache pass-through and save API spend.
	sampleCheck := title
	if translateBody && summary != "" {
		sampleCheck += " " + summary
	}
	if isAlreadyTargetLanguage(sampleCheck, targetLang) {
		return &db.ItemTranslation{
			ItemID:            item.ID,
			TargetLang:        targetLang,
			TranslatedTitle:   title,
			TranslatedSummary: summary,
			TranslatedHTML:    bodyHTML,
			BilingualHTML:     bodyHTML,
			TranslatedText:    item.ContentText,
			ProviderName:      tr.Name + " (auto-skip)",
		}, false, nil
	}

	// Collect segments: index 0 = title, optional summary, plus HTML text blocks.
	var segments []string
	titleIdx := -1
	if title != "" {
		titleIdx = len(segments)
		segments = append(segments, title)
	}

	var parsedDoc *htmlDocPlan
	summaryIdx := -1
	if translateBody {
		if bodyHTML != "" {
			parsedDoc = parseHTMLForTranslation(bodyHTML)
			for i := range parsedDoc.blocks {
				parsedDoc.blocks[i].segIdx = len(segments)
				segments = append(segments, parsedDoc.blocks[i].origText)
			}
		}
		if summary != "" && (parsedDoc == nil || len(parsedDoc.blocks) == 0 || !strings.EqualFold(stripPlain(summary), parsedDoc.blocks[0].origText)) {
			plainSum := stripPlain(summary)
			if plainSum != "" && len([]rune(plainSum)) <= 1200 {
				summaryIdx = len(segments)
				segments = append(segments, plainSum)
			}
		}
	}

	if len(segments) == 0 {
		return nil, true, nil
	}

	translatedSegs, err := s.TranslateBatch(ctx, tr, sec, segments, targetLang)
	if err != nil {
		return nil, false, err
	}

	trTitle := title
	if titleIdx >= 0 && titleIdx < len(translatedSegs) && strings.TrimSpace(translatedSegs[titleIdx]) != "" {
		trTitle = strings.TrimSpace(translatedSegs[titleIdx])
	}

	var trSummary, trHTML, biHTML, trText string
	if translateBody {
		if parsedDoc != nil && len(parsedDoc.blocks) > 0 {
			blockMap := make(map[int]string, len(parsedDoc.blocks))
			var plainParts []string
			for _, b := range parsedDoc.blocks {
				if b.segIdx >= 0 && b.segIdx < len(translatedSegs) {
					val := strings.TrimSpace(translatedSegs[b.segIdx])
					if val != "" {
						blockMap[b.id] = val
						plainParts = append(plainParts, val)
					}
				}
			}
			trHTML, biHTML = renderTranslatedHTML(parsedDoc, blockMap)
			trText = strings.Join(plainParts, "\n")
			if len(plainParts) > 0 {
				trSummary = plainParts[0]
			}
		}
		if summaryIdx >= 0 && summaryIdx < len(translatedSegs) && strings.TrimSpace(translatedSegs[summaryIdx]) != "" {
			trSummary = strings.TrimSpace(translatedSegs[summaryIdx])
		}
		if trHTML == "" && trSummary != "" {
			trHTML = "<p>" + html.EscapeString(trSummary) + "</p>"
			if summary != "" {
				biHTML = "<p>" + html.EscapeString(stripPlain(summary)) + "</p>" + renderBilingualParaHTML(trSummary)
			} else {
				biHTML = trHTML
			}
			if trText == "" {
				trText = trSummary
			}
		}
	}

	return &db.ItemTranslation{
		ItemID:            item.ID,
		TargetLang:        targetLang,
		TranslatedTitle:   trTitle,
		TranslatedSummary: trSummary,
		TranslatedHTML:    trHTML,
		BilingualHTML:     biHTML,
		TranslatedText:    trText,
		ProviderName:      tr.Name,
	}, false, nil
}

// ============================================================================
// Multi-Provider Translation Backends (LLM / DeepL / Google / Azure)
// ============================================================================

func (s *Service) TranslateBatch(
	ctx context.Context,
	tr *db.Translator,
	sec db.TranslatorSecret,
	texts []string,
	targetLang string,
) ([]string, error) {
	if len(texts) == 0 {
		return nil, nil
	}
	switch strings.ToLower(strings.TrimSpace(tr.Provider)) {
	case db.TranslatorProviderLLM:
		return s.translateViaLLM(ctx, tr, sec, texts, targetLang)
	case db.TranslatorProviderDeepL:
		return s.translateViaDeepL(ctx, tr, sec, texts, targetLang)
	case db.TranslatorProviderGoogle:
		return s.translateViaGoogle(ctx, tr, sec, texts, targetLang)
	case db.TranslatorProviderAzure:
		return s.translateViaAzure(ctx, tr, sec, texts, targetLang)
	default:
		return nil, fmt.Errorf("unsupported translation provider: %q", tr.Provider)
	}
}

func (s *Service) translateViaLLM(
	ctx context.Context,
	tr *db.Translator,
	sec db.TranslatorSecret,
	texts []string,
	targetLang string,
) ([]string, error) {
	parsed, err := s.callLLMOnce(ctx, tr, sec, texts, targetLang, false)
	if err == nil && len(parsed) == len(texts) {
		return parsed, nil
	}
	if len(texts) == 1 {
		return parsed, err
	}
	// Retry once with explicit strict element-count enforcement to prevent paragraph misalignment.
	if parsed2, err2 := s.callLLMOnce(ctx, tr, sec, texts, targetLang, true); err2 == nil && len(parsed2) == len(texts) {
		return parsed2, nil
	}
	// Safe fallback: translate each segment individually so bilingual pairs NEVER misalign!
	out := make([]string, len(texts))
	for i, seg := range texts {
		one, oneErr := s.callLLMOnce(ctx, tr, sec, []string{seg}, targetLang, false)
		if oneErr != nil || len(one) == 0 || strings.TrimSpace(one[0]) == "" {
			if err != nil {
				return nil, err
			}
			return nil, fmt.Errorf("LLM returned misaligned batch and single-item fallback failed: %v", oneErr)
		}
		out[i] = one[0]
	}
	return out, nil
}

func (s *Service) callLLMOnce(
	ctx context.Context,
	tr *db.Translator,
	sec db.TranslatorSecret,
	texts []string,
	targetLang string,
	strictRetry bool,
) ([]string, error) {
	endpoint := normalizeOpenAIEndpoint(tr.BaseURL)
	if _, err := netutil.ValidateOutboundURL(endpoint, s.allowPrivate.Load()); err != nil {
		return nil, fmt.Errorf("invalid LLM endpoint: %w", err)
	}
	model := strings.TrimSpace(tr.Model)
	if model == "" {
		model = "gpt-4o-mini"
	}
	langName := humanLangName(targetLang)
	sysPrompt := fmt.Sprintf(
		"You are a professional RSS news and technical article translator. "+
			"Translate every item in the user's JSON string array accurately and naturally into %s (%s). "+
			"Preserve technical terms, brand names, code identifiers, and URLs cleanly. "+
			"Return ONLY a valid JSON array of translated strings with the EXACT SAME length (%d) and order as the input array. No markdown fences, no commentary.",
		langName, targetLang, len(texts),
	)
	if strictRetry {
		sysPrompt += fmt.Sprintf("\nCRITICAL: Do NOT merge or split items. Your JSON array MUST contain EXACTLY %d strings.", len(texts))
	}
	if extra := strings.TrimSpace(tr.SystemPrompt); extra != "" {
		sysPrompt += "\nAdditional user style instruction: " + extra
	}

	inputJSON, _ := json.Marshal(texts)
	payload := map[string]any{
		"model":       model,
		"temperature": 0.15,
		"messages": []map[string]string{
			{"role": "system", "content": sysPrompt},
			{"role": "user", "content": string(inputJSON)},
		},
	}
	bodyBytes, _ := json.Marshal(payload)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	if sec.APIKey != "" {
		req.Header.Set("Authorization", "Bearer "+sec.APIKey)
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("LLM API request failed: %w", err)
	}
	defer resp.Body.Close()
	rawResp, _ := io.ReadAll(io.LimitReader(resp.Body, 4*1024*1024))
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("LLM API HTTP %d: %s", resp.StatusCode, truncateErr(string(rawResp)))
	}

	var chatResp struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
		Error *struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.Unmarshal(rawResp, &chatResp); err != nil {
		return nil, fmt.Errorf("parse LLM response JSON: %w", err)
	}
	if chatResp.Error != nil && chatResp.Error.Message != "" {
		return nil, fmt.Errorf("LLM API error: %s", chatResp.Error.Message)
	}
	if len(chatResp.Choices) == 0 {
		return nil, errors.New("LLM API returned empty choices")
	}
	content := strings.TrimSpace(chatResp.Choices[0].Message.Content)
	parsed := extractJSONStringArray(content)
	if len(parsed) == len(texts) {
		return parsed, nil
	}
	if len(texts) == 1 && content != "" {
		cleaned := strings.Trim(content, "`\" \n\r\t")
		return []string{cleaned}, nil
	}
	return nil, fmt.Errorf("LLM returned %d segments, expected %d", len(parsed), len(texts))
}

func (s *Service) translateViaDeepL(
	ctx context.Context,
	tr *db.Translator,
	sec db.TranslatorSecret,
	texts []string,
	targetLang string,
) ([]string, error) {
	endpoint := strings.TrimSpace(tr.BaseURL)
	if endpoint == "" {
		if strings.HasSuffix(sec.APIKey, ":fx") {
			endpoint = "https://api-free.deepl.com/v2/translate"
		} else {
			endpoint = "https://api.deepl.com/v2/translate"
		}
	} else if u, err := url.Parse(endpoint); err == nil && (u.Path == "" || u.Path == "/") {
		endpoint = strings.TrimRight(endpoint, "/") + "/v2/translate"
	}

	if sec.APIKey == "" && strings.Contains(strings.ToLower(endpoint), "deepl.com") {
		return nil, errors.New("DeepL 官方接口需要填写 API Key")
	}

	deeplLang := mapDeepLLang(targetLang)
	// Support both official DeepL v2 array payload and single-text DeepLX endpoints.
	isDeepLX := strings.Contains(strings.ToLower(endpoint), "deeplx") || (sec.APIKey == "" && !strings.Contains(strings.ToLower(endpoint), "deepl.com"))
	if isDeepLX && len(texts) > 1 {
		out := make([]string, len(texts))
		for i, t := range texts {
			one, err := s.callDeepLOnce(ctx, endpoint, sec.APIKey, []string{t}, deeplLang, true)
			if err != nil {
				return nil, err
			}
			if len(one) > 0 {
				out[i] = one[0]
			}
		}
		return out, nil
	}
	return s.callDeepLOnce(ctx, endpoint, sec.APIKey, texts, deeplLang, isDeepLX)
}

func (s *Service) callDeepLOnce(ctx context.Context, endpoint, apiKey string, texts []string, deeplLang string, singlePayload bool) ([]string, error) {
	var bodyObj any
	if singlePayload && len(texts) == 1 {
		bodyObj = map[string]any{
			"text":        texts[0],
			"target_lang": strings.Split(deeplLang, "-")[0],
		}
	} else {
		bodyObj = map[string]any{
			"text":        texts,
			"target_lang": deeplLang,
		}
	}
	rawBody, _ := json.Marshal(bodyObj)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(rawBody))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	if apiKey != "" {
		req.Header.Set("Authorization", "DeepL-Auth-Key "+apiKey)
	}
	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("DeepL request failed: %w", err)
	}
	defer resp.Body.Close()
	rawResp, _ := io.ReadAll(io.LimitReader(resp.Body, 4*1024*1024))
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("DeepL API HTTP %d: %s", resp.StatusCode, truncateErr(string(rawResp)))
	}

	// Official DeepL response: {"translations": [{"text": "..."}]}
	var official struct {
		Translations []struct {
			Text string `json:"text"`
		} `json:"translations"`
		Data    string `json:"data"`
		Message string `json:"message"`
	}
	if err := json.Unmarshal(rawResp, &official); err != nil {
		return nil, fmt.Errorf("parse DeepL response: %w", err)
	}
	if len(official.Translations) > 0 {
		out := make([]string, len(texts))
		for i := range texts {
			if i < len(official.Translations) {
				out[i] = official.Translations[i].Text
			} else {
				out[i] = texts[i]
			}
		}
		return out, nil
	}
	if strings.TrimSpace(official.Data) != "" && len(texts) == 1 {
		return []string{official.Data}, nil
	}
	if official.Message != "" {
		return nil, fmt.Errorf("DeepL error: %s", official.Message)
	}
	return nil, errors.New("DeepL returned empty translations")
}

func (s *Service) translateViaGoogle(
	ctx context.Context,
	tr *db.Translator,
	sec db.TranslatorSecret,
	texts []string,
	targetLang string,
) ([]string, error) {
	gLang := mapGoogleLang(targetLang)
	// Mode 1: Official Google Cloud Translation API v2 when API Key is provided.
	if sec.APIKey != "" {
		endpoint := strings.TrimSpace(tr.BaseURL)
		if endpoint == "" {
			endpoint = "https://translation.googleapis.com/language/translate/v2"
		}
		u, err := netutil.ValidateOutboundURL(endpoint, s.allowPrivate.Load())
		if err != nil {
			return nil, fmt.Errorf("invalid Google Translate URL: %w", err)
		}

		payload, _ := json.Marshal(map[string]any{
			"q":      texts,
			"target": gLang,
			"format": "text",
		})
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, u.String(), bytes.NewReader(payload))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Content-Type", "application/json")
		// Pass API key via header instead of ?key= query string so network errors never leak the secret!
		req.Header.Set("X-Goog-Api-Key", sec.APIKey)
		resp, err := s.httpClient.Do(req)
		if err != nil {
			return nil, fmt.Errorf("Google Cloud Translate request failed: %w", err)
		}
		defer resp.Body.Close()
		rawResp, _ := io.ReadAll(io.LimitReader(resp.Body, 4*1024*1024))
		if resp.StatusCode >= 400 {
			return nil, fmt.Errorf("Google Translate HTTP %d: %s", resp.StatusCode, truncateErr(string(rawResp)))
		}
		var gResp struct {
			Data struct {
				Translations []struct {
					TranslatedText string `json:"translatedText"`
				} `json:"translations"`
			} `json:"data"`
		}
		if err := json.Unmarshal(rawResp, &gResp); err != nil {
			return nil, fmt.Errorf("parse Google Cloud Translate JSON: %w", err)
		}
		if len(gResp.Data.Translations) == 0 {
			return nil, errors.New("Google Cloud Translate returned empty translations")
		}
		out := make([]string, len(texts))
		for i := range texts {
			if i < len(gResp.Data.Translations) {
				out[i] = html.UnescapeString(gResp.Data.Translations[i].TranslatedText)
			} else {
				out[i] = texts[i]
			}
		}
		return out, nil
	}

	// Mode 2: Keyless Google Translate GTX endpoint (free, zero API key required).
	base := strings.TrimSpace(tr.BaseURL)
	if base == "" {
		base = "https://translate.googleapis.com/translate_a/single"
	}

	// Batch short slices together via sentinel separator to minimize HTTP round-trips.
	if len(texts) > 1 {
		joined := strings.Join(texts, googleFreeSep)
		if len([]rune(joined)) <= 3200 {
			if one, err := s.callGoogleFreeOnce(ctx, base, joined, gLang); err == nil {
				parts := splitBySentinel(one)
				if len(parts) == len(texts) {
					return parts, nil
				}
			}
		}
	}

	out := make([]string, len(texts))
	for i, txt := range texts {
		res, err := s.callGoogleFreeOnce(ctx, base, txt, gLang)
		if err != nil {
			return nil, err
		}
		out[i] = res
	}
	return out, nil
}

func (s *Service) callGoogleFreeOnce(ctx context.Context, base, text, gLang string) (string, error) {
	form := url.Values{}
	form.Set("client", "gtx")
	form.Set("sl", "auto")
	form.Set("tl", gLang)
	form.Set("dt", "t")
	form.Set("q", text)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, base, strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded; charset=utf-8")
	req.Header.Set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("Google Translate free endpoint failed: %w", err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 2*1024*1024))
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("Google Translate HTTP %d: %s", resp.StatusCode, truncateErr(string(raw)))
	}

	var arr []any
	if err := json.Unmarshal(raw, &arr); err != nil || len(arr) == 0 {
		return "", fmt.Errorf("parse Google Translate response failed")
	}
	segs, ok := arr[0].([]any)
	if !ok {
		return "", errors.New("unexpected Google Translate payload structure")
	}
	var sb strings.Builder
	for _, seg := range segs {
		pair, ok := seg.([]any)
		if ok && len(pair) > 0 {
			if piece, ok := pair[0].(string); ok {
				sb.WriteString(piece)
			}
		}
	}
	return strings.TrimSpace(sb.String()), nil
}

func (s *Service) translateViaAzure(
	ctx context.Context,
	tr *db.Translator,
	sec db.TranslatorSecret,
	texts []string,
	targetLang string,
) ([]string, error) {
	if sec.APIKey == "" {
		return nil, errors.New("微软 Azure 翻译需要填写 API Key")
	}
	endpoint := strings.TrimSpace(tr.BaseURL)
	if endpoint == "" {
		endpoint = "https://api.cognitive.microsofttranslator.com/translate"
	}
	u, err := url.Parse(endpoint)
	if err != nil {
		return nil, fmt.Errorf("invalid Azure Translator URL: %w", err)
	}
	q := u.Query()
	if q.Get("api-version") == "" {
		q.Set("api-version", "3.0")
	}
	q.Set("to", mapAzureLang(targetLang))
	u.RawQuery = q.Encode()

	items := make([]map[string]string, len(texts))
	for i, t := range texts {
		items[i] = map[string]string{"Text": t}
	}
	rawBody, _ := json.Marshal(items)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, u.String(), bytes.NewReader(rawBody))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Ocp-Apim-Subscription-Key", sec.APIKey)
	if sec.Region != "" {
		req.Header.Set("Ocp-Apim-Subscription-Region", sec.Region)
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("Azure Translator request failed: %w", err)
	}
	defer resp.Body.Close()
	rawResp, _ := io.ReadAll(io.LimitReader(resp.Body, 4*1024*1024))
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("Azure Translator HTTP %d: %s", resp.StatusCode, truncateErr(string(rawResp)))
	}

	var aResp []struct {
		Translations []struct {
			Text string `json:"text"`
		} `json:"translations"`
	}
	if err := json.Unmarshal(rawResp, &aResp); err != nil {
		return nil, fmt.Errorf("parse Azure Translator JSON: %w", err)
	}
	out := make([]string, len(texts))
	for i := range texts {
		if i < len(aResp) && len(aResp[i].Translations) > 0 {
			out[i] = aResp[i].Translations[0].Text
		} else {
			out[i] = texts[i]
		}
	}
	return out, nil
}

// ============================================================================
// HTML-Preserving Paragraph Extractor & Bilingual / Translated-Only Renderer
// ============================================================================

type htmlBlockRef struct {
	id       int
	node     *xnethtml.Node
	origText string
	segIdx   int
}

type htmlDocPlan struct {
	root   *xnethtml.Node
	blocks []htmlBlockRef
}

var (
	skipSubtreeTags = map[string]bool{
		"pre": true, "code": true, "script": true, "style": true,
		"svg": true, "iframe": true, "video": true, "audio": true, "noscript": true,
	}
	blockContainerTags = map[string]bool{
		"p": true, "h1": true, "h2": true, "h3": true, "h4": true, "h5": true, "h6": true,
		"blockquote": true, "li": true, "figcaption": true, "dt": true, "dd": true, "div": true,
	}
	urlOnlyRe = regexp.MustCompile(`^https?://\S+$`)
)

func parseHTMLForTranslation(rawHTML string) *htmlDocPlan {
	container := &xnethtml.Node{
		Type:     xnethtml.ElementNode,
		DataAtom: atom.Body,
		Data:     "body",
	}
	nodes, err := xnethtml.ParseFragment(strings.NewReader(rawHTML), container)
	if err != nil {
		return &htmlDocPlan{root: container}
	}
	for _, n := range nodes {
		container.AppendChild(n)
	}

	plan := &htmlDocPlan{root: container}
	totalRunes := 0

	var walk func(n *xnethtml.Node)
	walk = func(n *xnethtml.Node) {
		if len(plan.blocks) >= maxBlocksPerArticle || totalRunes >= maxRunesPerArticle {
			return
		}
		if n.Type == xnethtml.ElementNode {
			tag := strings.ToLower(n.Data)
			if skipSubtreeTags[tag] {
				return
			}
			if blockContainerTags[tag] && !hasNestedBlockChild(n) {
				txt := extractNodePlainText(n)
				if isTranslatableText(txt) {
					rlen := len([]rune(txt))
					if totalRunes+rlen <= maxRunesPerArticle || len(plan.blocks) == 0 {
						plan.blocks = append(plan.blocks, htmlBlockRef{
							id:       len(plan.blocks),
							node:     n,
							origText: txt,
							segIdx:   -1,
						})
						totalRunes += rlen
					}
				}
				return
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(container)

	// Fallback for legacy RSS descriptions that use bare text / <br> separators without block tags (<p>/<div>).
	if len(plan.blocks) == 0 {
		brNormRe := regexp.MustCompile(`(?i)<br\s*/?>`)
		if brNormRe.MatchString(rawHTML) || isTranslatableText(extractNodePlainText(container)) {
			parts := brNormRe.Split(rawHTML, -1)
			rebuilt := &xnethtml.Node{Type: xnethtml.ElementNode, DataAtom: atom.Body, Data: "body"}
			for _, part := range parts {
				part = strings.TrimSpace(part)
				if part == "" {
					continue
				}
				pNode := &xnethtml.Node{Type: xnethtml.ElementNode, DataAtom: atom.P, Data: "p"}
				if sub, pErr := xnethtml.ParseFragment(strings.NewReader(part), pNode); pErr == nil {
					for _, sn := range sub {
						pNode.AppendChild(sn)
					}
				}
				rebuilt.AppendChild(pNode)
			}
			if rebuilt.FirstChild != nil {
				plan.root = rebuilt
				totalRunes = 0
				walk(rebuilt)
			}
		}
	}
	return plan
}

func hasNestedBlockChild(n *xnethtml.Node) bool {
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if c.Type == xnethtml.ElementNode {
			tag := strings.ToLower(c.Data)
			if blockContainerTags[tag] || tag == "ul" || tag == "ol" || tag == "table" || tag == "section" || tag == "article" || tag == "figure" {
				return true
			}
			if hasNestedBlockChild(c) {
				return true
			}
		}
	}
	return false
}

func extractNodePlainText(n *xnethtml.Node) string {
	var sb strings.Builder
	var walk func(*xnethtml.Node)
	walk = func(cur *xnethtml.Node) {
		if cur.Type == xnethtml.TextNode {
			sb.WriteString(cur.Data)
			return
		}
		if cur.Type == xnethtml.ElementNode {
			tag := strings.ToLower(cur.Data)
			if skipSubtreeTags[tag] {
				return
			}
			if tag == "br" {
				sb.WriteString(" ")
				return
			}
		}
		for c := cur.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(n)
	return strings.Join(strings.Fields(sb.String()), " ")
}

func isTranslatableText(s string) bool {
	s = strings.TrimSpace(s)
	if len([]rune(s)) < 2 || urlOnlyRe.MatchString(s) {
		return false
	}
	for _, r := range s {
		if unicode.IsLetter(r) {
			return true
		}
	}
	return false
}

func renderTranslatedHTML(plan *htmlDocPlan, blockMap map[int]string) (translatedHTML string, bilingualHTML string) {
	nodeToID := make(map[*xnethtml.Node]int, len(plan.blocks))
	for _, b := range plan.blocks {
		nodeToID[b.node] = b.id
	}

	var trBuf, biBuf bytes.Buffer
	var renderOne func(buf *bytes.Buffer, n *xnethtml.Node, bilingual bool)
	renderOne = func(buf *bytes.Buffer, n *xnethtml.Node, bilingual bool) {
		if id, ok := nodeToID[n]; ok {
			if trTxt, hasTr := blockMap[id]; hasTr && trTxt != "" {
				tag := strings.ToLower(n.Data)
				if !bilingual {
					// Translated-only: preserve inline media AND primary safe links cleanly!
					var imgs bytes.Buffer
					collectInlineMedia(n, &imgs)
					if imgs.Len() > 0 {
						buf.Write(imgs.Bytes())
					}
					links := collectInlineLinks(n)
					buf.WriteString("<" + tag + ">")
					if len(links) == 1 && strings.EqualFold(strings.TrimSpace(links[0].text), strings.TrimSpace(extractNodePlainText(n))) {
						buf.WriteString(`<a href="` + html.EscapeString(links[0].href) + `">` + html.EscapeString(trTxt) + `</a>`)
					} else {
						buf.WriteString(html.EscapeString(trTxt))
						for _, lk := range links {
							if lk.href != "" {
								buf.WriteString(` <a href="` + html.EscapeString(lk.href) + `">[↗]</a>`)
							}
						}
					}
					buf.WriteString("</" + tag + ">")
					return
				}
				// Bilingual: render untouched original block + styled translated block right below!
				if tag == "li" {
					buf.WriteString("<li>")
					for c := n.FirstChild; c != nil; c = c.NextSibling {
						_ = xnethtml.Render(buf, c)
					}
					buf.WriteString(renderBilingualDivHTML(trTxt))
					buf.WriteString("</li>")
					return
				}
				_ = xnethtml.Render(buf, n)
				buf.WriteString(renderBilingualParaHTML(trTxt))
				return
			}
		}

		if n == plan.root {
			for c := n.FirstChild; c != nil; c = c.NextSibling {
				renderOne(buf, c, bilingual)
			}
			return
		}
		if n.Type == xnethtml.ElementNode && n.FirstChild != nil && containsAnyTarget(n, nodeToID) {
			writeStartTag(buf, n)
			for c := n.FirstChild; c != nil; c = c.NextSibling {
				renderOne(buf, c, bilingual)
			}
			buf.WriteString("</" + n.Data + ">")
			return
		}
		_ = xnethtml.Render(buf, n)
	}

	renderOne(&trBuf, plan.root, false)
	renderOne(&biBuf, plan.root, true)
	return strings.TrimSpace(trBuf.String()), strings.TrimSpace(biBuf.String())
}

func containsAnyTarget(n *xnethtml.Node, targets map[*xnethtml.Node]int) bool {
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if _, ok := targets[c]; ok {
			return true
		}
		if containsAnyTarget(c, targets) {
			return true
		}
	}
	return false
}

type inlineLinkRef struct {
	href string
	text string
}

func collectInlineLinks(n *xnethtml.Node) []inlineLinkRef {
	var out []inlineLinkRef
	seen := map[string]bool{}
	var walk func(*xnethtml.Node)
	walk = func(cur *xnethtml.Node) {
		for c := cur.FirstChild; c != nil; c = c.NextSibling {
			if c.Type == xnethtml.ElementNode && strings.EqualFold(c.Data, "a") {
				for _, a := range c.Attr {
					if strings.EqualFold(a.Key, "href") {
						href := strings.TrimSpace(a.Val)
						low := strings.ToLower(href)
						if (strings.HasPrefix(low, "http://") || strings.HasPrefix(low, "https://")) && !seen[href] {
							seen[href] = true
							out = append(out, inlineLinkRef{href: href, text: extractNodePlainText(c)})
						}
						break
					}
				}
			}
			walk(c)
		}
	}
	walk(n)
	if len(out) > 4 {
		out = out[:4]
	}
	return out
}

func collectInlineMedia(n *xnethtml.Node, buf *bytes.Buffer) {
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if c.Type == xnethtml.ElementNode {
			tag := strings.ToLower(c.Data)
			if tag == "img" || tag == "video" || tag == "picture" {
				buf.WriteString("<p>")
				_ = xnethtml.Render(buf, c)
				buf.WriteString("</p>")
				continue
			}
		}
		collectInlineMedia(c, buf)
	}
}

func writeStartTag(buf *bytes.Buffer, n *xnethtml.Node) {
	buf.WriteString("<")
	buf.WriteString(n.Data)
	for _, a := range n.Attr {
		buf.WriteString(" ")
		buf.WriteString(a.Key)
		buf.WriteString(`="`)
		buf.WriteString(html.EscapeString(a.Val))
		buf.WriteString(`"`)
	}
	buf.WriteString(">")
}

func renderBilingualParaHTML(trTxt string) string {
	return `<p class="rssbar-tr-bi" style="margin:4px 0 12px;padding:4px 0 4px 10px;border-left:2.5px solid #006fff;color:#475569;">` + html.EscapeString(trTxt) + `</p>`
}

func renderBilingualDivHTML(trTxt string) string {
	return `<div class="rssbar-tr-bi" style="margin:4px 0 6px;padding:3px 0 3px 10px;border-left:2.5px solid #006fff;color:#475569;">` + html.EscapeString(trTxt) + `</div>`
}

// ============================================================================
// Helpers: Endpoint & Language Mapping, JSON Extraction, Language Heuristic
// ============================================================================

func normalizeOpenAIEndpoint(baseURL string) string {
	u := strings.TrimRight(strings.TrimSpace(baseURL), "/")
	if u == "" {
		return "https://api.openai.com/v1/chat/completions"
	}
	low := strings.ToLower(u)
	if strings.HasSuffix(low, "/chat/completions") {
		return u
	}
	if strings.HasSuffix(low, "/v1") || strings.HasSuffix(low, "/openai") || strings.HasSuffix(low, "/v1beta/openai") || strings.HasSuffix(low, "/api/v1") || strings.HasSuffix(low, "/compatible-mode/v1") {
		return u + "/chat/completions"
	}
	return u + "/v1/chat/completions"
}

func humanLangName(code string) string {
	switch strings.ToLower(strings.TrimSpace(code)) {
	case "zh-cn", "zh", "zh-hans":
		return "Simplified Chinese"
	case "zh-tw", "zh-hant":
		return "Traditional Chinese"
	case "en", "en-us", "en-gb":
		return "English"
	case "ja", "jp":
		return "Japanese"
	case "ko", "kr":
		return "Korean"
	case "fr":
		return "French"
	case "de":
		return "German"
	case "es":
		return "Spanish"
	case "ru":
		return "Russian"
	default:
		return code
	}
}

func mapDeepLLang(code string) string {
	switch strings.ToLower(strings.TrimSpace(code)) {
	case "zh-cn", "zh", "zh-hans":
		return "ZH-HANS"
	case "zh-tw", "zh-hant":
		return "ZH-HANT"
	case "en", "en-us":
		return "EN-US"
	case "en-gb":
		return "EN-GB"
	case "ja", "jp":
		return "JA"
	case "ko", "kr":
		return "KO"
	case "fr":
		return "FR"
	case "de":
		return "DE"
	case "es":
		return "ES"
	case "ru":
		return "RU"
	default:
		return strings.ToUpper(strings.TrimSpace(code))
	}
}

func mapGoogleLang(code string) string {
	switch strings.ToLower(strings.TrimSpace(code)) {
	case "zh", "zh-cn", "zh-hans":
		return "zh-CN"
	case "zh-tw", "zh-hant":
		return "zh-TW"
	case "jp":
		return "ja"
	case "kr":
		return "ko"
	default:
		return strings.TrimSpace(code)
	}
}

func mapAzureLang(code string) string {
	switch strings.ToLower(strings.TrimSpace(code)) {
	case "zh", "zh-cn", "zh-hans":
		return "zh-Hans"
	case "zh-tw", "zh-hant":
		return "zh-Hant"
	case "jp":
		return "ja"
	case "kr":
		return "ko"
	default:
		return strings.TrimSpace(code)
	}
}

var codeFenceRe = regexp.MustCompile("(?s)```(?:json)?\\s*(\\[.*\\]|\\{.*\\})\\s*```")

func extractJSONStringArray(raw string) []string {
	s := strings.TrimSpace(raw)
	if m := codeFenceRe.FindStringSubmatch(s); len(m) == 2 {
		s = strings.TrimSpace(m[1])
	}
	var arr []string
	if json.Unmarshal([]byte(s), &arr) == nil && len(arr) > 0 {
		return arr
	}
	// Handle {"translations": [...]} wrapper
	var wrap struct {
		Translations []string `json:"translations"`
		Items        []string `json:"items"`
	}
	if json.Unmarshal([]byte(s), &wrap) == nil {
		if len(wrap.Translations) > 0 {
			return wrap.Translations
		}
		if len(wrap.Items) > 0 {
			return wrap.Items
		}
	}
	// Bracket slice fallback
	start := strings.IndexByte(s, '[')
	end := strings.LastIndexByte(s, ']')
	if start >= 0 && end > start {
		if json.Unmarshal([]byte(s[start:end+1]), &arr) == nil && len(arr) > 0 {
			return arr
		}
	}
	return nil
}

func splitBySentinel(s string) []string {
	// Tolerate minor whitespace shifts Google Translate might add around the sentinel.
	re := regexp.MustCompile(`\s*\[\[\[\s*RSSBAR_TR_SEP\s*\]\]\]\s*`)
	parts := re.Split(s, -1)
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		out = append(out, strings.TrimSpace(p))
	}
	return out
}

var (
	englishStopwords = map[string]bool{
		"the": true, "and": true, "for": true, "that": true, "with": true, "from": true,
		"this": true, "are": true, "was": true, "were": true, "have": true, "has": true,
		"will": true, "into": true, "about": true, "after": true, "your": true, "their": true,
		"what": true, "when": true, "where": true, "which": true, "been": true, "more": true,
	}
	// Simplified-Chinese-only characters, particles, and punctuation absent from Japanese Kanji.
	chineseDistinctChars = "这那们让为个从对给您咱哪什吗呢吧啊嘛么，。“”《》"
)

func isAlreadyTargetLanguage(text, targetLang string) bool {
	lowLang := strings.ToLower(strings.TrimSpace(targetLang))
	var letters, han, kana, hangul, latin, nonASCIILatin int
	hasChineseMarker := false
	for _, r := range text {
		if strings.ContainsRune(chineseDistinctChars, r) {
			hasChineseMarker = true
		}
		if !unicode.IsLetter(r) {
			continue
		}
		letters++
		switch {
		case unicode.In(r, unicode.Han):
			han++
		case unicode.In(r, unicode.Hiragana, unicode.Katakana):
			kana++
		case unicode.In(r, unicode.Hangul):
			hangul++
		case unicode.In(r, unicode.Latin):
			latin++
			if r > 127 {
				nonASCIILatin++
			}
		}
	}
	if letters < 6 {
		return false
	}
	switch {
	case strings.HasPrefix(lowLang, "zh"):
		// Require no Japanese kana / Korean hangul AND either distinct Chinese function chars/punctuation
		// or substantial Han text so short Kanji-only Japanese headlines are never falsely skipped.
		return kana == 0 && hangul == 0 && float64(han)/float64(letters) >= 0.45 && (hasChineseMarker || han >= 18)
	case lowLang == "ja" || lowLang == "jp":
		return kana >= 3 && float64(han+kana)/float64(letters) >= 0.55
	case lowLang == "ko" || lowLang == "kr":
		return float64(hangul)/float64(letters) >= 0.5
	case strings.HasPrefix(lowLang, "en"):
		// Never skip French/German/Spanish/Italian solely by Latin ratio!
		// Require pure ASCII Latin + multiple unambiguous English stopwords.
		if han > 0 || kana > 0 || hangul > 0 || nonASCIILatin > 0 || float64(latin)/float64(letters) < 0.85 {
			return false
		}
		words := strings.FieldsFunc(strings.ToLower(text), func(r rune) bool { return !unicode.IsLetter(r) })
		if len(words) < 5 {
			return false
		}
		hits := 0
		for _, w := range words {
			if englishStopwords[w] {
				hits++
				if hits >= 2 {
					return true
				}
			}
		}
		return false
	default:
		return false
	}
}

func stripPlain(s string) string {
	if !strings.Contains(s, "<") {
		return strings.Join(strings.Fields(s), " ")
	}
	doc, err := xnethtml.Parse(strings.NewReader(s))
	if err != nil {
		return strings.Join(strings.Fields(s), " ")
	}
	return extractNodePlainText(doc)
}

func truncateErr(s string) string {
	s = strings.TrimSpace(s)
	if len(s) > 260 {
		return s[:260] + "..."
	}
	return s
}
