package translate

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
)

func TestAllFourProvidersAndHTMLBilingualSwitch(t *testing.T) {
	ctx := context.Background()
	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	vault := crypto.NewVault("translate-test-secret-key")
	svc := New(store, vault)
	svc.SetAllowPrivateNet(true)

	// 1. Mock OpenAI-compatible LLM Server
	llmCalls := 0
	mockLLM := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		llmCalls++
		if r.Header.Get("Authorization") != "Bearer sk-test-llm-key" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		var req struct {
			Messages []struct {
				Role    string `json:"role"`
				Content string `json:"content"`
			} `json:"messages"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		var inputs []string
		_ = json.Unmarshal([]byte(req.Messages[1].Content), &inputs)
		outs := make([]string, len(inputs))
		for i, s := range inputs {
			outs[i] = "[LLM译文] " + s
		}
		rawArr, _ := json.Marshal(outs)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []map[string]any{
				{"message": map[string]string{"content": "```json\n" + string(rawArr) + "\n```"}},
			},
		})
	}))
	defer mockLLM.Close()

	// 2. Mock DeepL Server
	mockDeepL := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "DeepL-Auth-Key deepl-secret:fx" {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		var req struct {
			Text       []string `json:"text"`
			TargetLang string   `json:"target_lang"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		if req.TargetLang != "ZH-HANS" {
			t.Errorf("expected ZH-HANS for zh-CN, got %q", req.TargetLang)
		}
		trs := make([]map[string]string, len(req.Text))
		for i, s := range req.Text {
			trs[i] = map[string]string{"text": "[DeepL译文] " + s}
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"translations": trs})
	}))
	defer mockDeepL.Close()

	// 3. Mock Google Cloud v2 & Google Free GTX Server
	mockGoogle := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("key") != "" {
			t.Errorf("Google API key must NEVER be sent in URL query string")
		}
		if r.Header.Get("X-Goog-Api-Key") == "g-api-key" {
			var req struct {
				Q []string `json:"q"`
			}
			_ = json.NewDecoder(r.Body).Decode(&req)
			trs := make([]map[string]string, len(req.Q))
			for i, s := range req.Q {
				trs[i] = map[string]string{"translatedText": "[GoogleV2译文] " + s}
			}
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]any{"translations": trs}})
			return
		}
		// Free GTX form POST
		_ = r.ParseForm()
		q := r.FormValue("q")
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode([]any{
			[]any{[]any{"[Google免费译文] " + q, q}},
		})
	}))
	defer mockGoogle.Close()

	// 4. Mock Azure Translator v3 Server
	mockAzure := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Ocp-Apim-Subscription-Key") != "az-key-123" || r.Header.Get("Ocp-Apim-Subscription-Region") != "eastasia" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		var req []struct {
			Text string `json:"text"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		resp := make([]map[string]any, len(req))
		for i, it := range req {
			resp[i] = map[string]any{
				"translations": []map[string]string{{"text": "[Azure译文] " + it.Text}},
			}
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(resp)
	}))
	defer mockAzure.Close()

	// Verify all 4 providers via TestTranslator
	encLLM, hintLLM, err := svc.EncryptSecret(db.TranslatorSecret{APIKey: "sk-test-llm-key"})
	if err != nil || strings.Contains(hintLLM, "test-llm") {
		t.Fatalf("EncryptSecret failed or leaked key: hint=%q err=%v", hintLLM, err)
	}
	trLLM := &db.Translator{
		Name:              "DeepSeek Test",
		Provider:          db.TranslatorProviderLLM,
		BaseURL:           mockLLM.URL + "/v1",
		Model:             "deepseek-chat",
		EncryptedSecret:   encLLM,
		APIKeyHint:        hintLLM,
		DefaultTargetLang: "zh-CN",
		IsDefault:         true,
	}
	if err := store.CreateOrUpdateTranslator(ctx, trLLM); err != nil {
		t.Fatalf("CreateOrUpdateTranslator: %v", err)
	}

	if r := svc.TestTranslator(ctx, trLLM, db.TranslatorSecret{APIKey: "sk-test-llm-key"}, "Hello RSSBar", "zh-CN"); !r.OK || !strings.Contains(r.SampleOut, "[LLM译文]") {
		t.Fatalf("LLM test failed: %+v", r)
	}
	if r := svc.TestTranslator(ctx, &db.Translator{Provider: db.TranslatorProviderDeepL, BaseURL: mockDeepL.URL}, db.TranslatorSecret{APIKey: "deepl-secret:fx"}, "Hello DeepL", "zh-CN"); !r.OK || !strings.Contains(r.SampleOut, "[DeepL译文]") {
		t.Fatalf("DeepL test failed: %+v", r)
	}
	if r := svc.TestTranslator(ctx, &db.Translator{Provider: db.TranslatorProviderGoogle, BaseURL: mockGoogle.URL}, db.TranslatorSecret{APIKey: "g-api-key"}, "Hello Google", "zh-CN"); !r.OK || !strings.Contains(r.SampleOut, "[GoogleV2译文]") {
		t.Fatalf("Google v2 test failed: %+v", r)
	}
	if r := svc.TestTranslator(ctx, &db.Translator{Provider: db.TranslatorProviderGoogle, BaseURL: mockGoogle.URL}, db.TranslatorSecret{}, "Hello Free", "zh-CN"); !r.OK || !strings.Contains(r.SampleOut, "[Google免费译文]") {
		t.Fatalf("Google free test failed: %+v", r)
	}
	if r := svc.TestTranslator(ctx, &db.Translator{Provider: db.TranslatorProviderAzure, BaseURL: mockAzure.URL}, db.TranslatorSecret{APIKey: "az-key-123", Region: "eastasia"}, "Hello Azure", "zh-CN"); !r.OK || !strings.Contains(r.SampleOut, "[Azure译文]") {
		t.Fatalf("Azure test failed: %+v", r)
	}

	// 5. End-to-end Source Item Translation + HTML Media/Code Preservation + Instant Bilingual <-> Translated-Only Switch
	src := &db.Source{
		Name:    "English Tech News",
		URL:     "https://tech.example.com/rss",
		SiteURL: "https://tech.example.com",
		Enabled: true,
	}
	if err := store.CreateSource(ctx, src, "initial"); err != nil {
		t.Fatalf("CreateSource: %v", err)
	}
	richHTML := `<figure><img src="https://tech.example.com/cover.jpg" alt="cover"/></figure><p>Adaptive RSS engines preserve images cleanly.</p><pre><code>fmt.Println("untouched code")</code></pre><blockquote><p>Speed matters on 1C1G servers.</p></blockquote>`
	if _, err := store.UpsertItems(ctx, src.ID, []db.Item{
		{
			GUID:         "en-1",
			CanonicalURL: "https://tech.example.com/1",
			Title:        "Next-Gen RSS Core Launched",
			Summary:      "Adaptive RSS engines preserve images cleanly.",
			ContentHTML:  richHTML,
			ContentText:  "Adaptive RSS engines preserve images cleanly.",
			PublishedAt:  time.Now().UTC(),
		},
		{
			GUID:         "zh-1",
			CanonicalURL: "https://tech.example.com/2",
			Title:        "这是一篇已经是简体中文的原生技术文章标题",
			Summary:      "这篇文章已经是中文内容，无需重复消耗翻译额度。",
			ContentHTML:  "<p>这篇文章已经是中文内容，无需重复消耗翻译额度。</p>",
			ContentText:  "这篇文章已经是中文内容，无需重复消耗翻译额度。",
			PublishedAt:  time.Now().UTC().Add(-time.Minute),
		},
	}); err != nil {
		t.Fatalf("UpsertItems: %v", err)
	}

	// Enable bilingual translation for this specific source
	if err := store.UpsertSourceTranslation(ctx, &db.SourceTranslation{
		SourceID:      src.ID,
		Enabled:       true,
		TranslatorID:  trLLM.ID,
		TargetLang:    "zh-CN",
		Mode:          db.TranslationModeBilingual,
		TranslateBody: true,
	}); err != nil {
		t.Fatalf("UpsertSourceTranslation: %v", err)
	}

	beforeCalls := llmCalls
	res, err := svc.TranslateSourceItems(ctx, src.ID, 10, false)
	if err != nil {
		t.Fatalf("TranslateSourceItems: %v", err)
	}
	if res.Translated != 2 || res.Failed != 0 {
		t.Fatalf("expected 2 cached translations (1 LLM + 1 zh auto-skip), got %+v", res)
	}
	// Crucial cost check: Chinese article must have auto-skipped LLM, so only 1 LLM call occurred!
	if llmCalls-beforeCalls != 1 {
		t.Fatalf("expected exactly 1 LLM API call (skipping already-Chinese article), got %d", llmCalls-beforeCalls)
	}

	// Verify Bilingual rendering preserves <img>, <pre><code>, original text AND translated text!
	rawItems, _ := store.ListItemsBySource(ctx, src.ID, 10)
	biCfg, _ := store.GetSourceTranslation(ctx, src.ID)
	biItems, sigBi := store.ApplyTranslations(ctx, rawItems, map[string]*db.SourceTranslation{src.ID: biCfg})
	if sigBi == "" {
		t.Fatalf("expected non-empty translation ETag signature")
	}
	if !strings.Contains(biItems[0].Title, "[LLM译文] Next-Gen RSS Core Launched | Next-Gen RSS Core Launched") {
		t.Fatalf("unexpected bilingual title: %q", biItems[0].Title)
	}
	if !strings.Contains(biItems[0].ContentHTML, `cover.jpg`) || !strings.Contains(biItems[0].ContentHTML, `fmt.Println`) {
		t.Fatalf("bilingual HTML lost image or code block: %s", biItems[0].ContentHTML)
	}
	if !strings.Contains(biItems[0].ContentHTML, "Adaptive RSS engines preserve images cleanly.") || !strings.Contains(biItems[0].ContentHTML, "[LLM译文] Adaptive RSS engines preserve images cleanly.") {
		t.Fatalf("bilingual HTML missing original or translated paragraph: %s", biItems[0].ContentHTML)
	}

	// Switch to translated_only -> instant 0-API-call re-render!
	biCfg.Mode = db.TranslationModeTranslatedOnly
	_ = store.UpsertSourceTranslation(ctx, biCfg)
	onlyItems, sigOnly := store.ApplyTranslations(ctx, rawItems, map[string]*db.SourceTranslation{src.ID: biCfg})
	if sigOnly == sigBi {
		t.Fatalf("expected ETag signature to change when switching bilingual -> translated_only")
	}
	if onlyItems[0].Title != "[LLM译文] Next-Gen RSS Core Launched" {
		t.Fatalf("unexpected translated_only title: %q", onlyItems[0].Title)
	}
	if !strings.Contains(onlyItems[0].ContentHTML, `cover.jpg`) || !strings.Contains(onlyItems[0].ContentHTML, `fmt.Println`) {
		t.Fatalf("translated_only HTML must still preserve images & code blocks: %s", onlyItems[0].ContentHTML)
	}
	if strings.Contains(onlyItems[0].ContentHTML, "rssbar-tr-bi") {
		t.Fatalf("translated_only HTML must NOT include bilingual divider blocks: %s", onlyItems[0].ContentHTML)
	}

	// Re-running TranslateSourceItems with force=false must make 0 new LLM calls (100% cache hit)
	res2, err := svc.TranslateSourceItems(ctx, src.ID, 10, false)
	if err != nil || res2.Translated != 0 || llmCalls-beforeCalls != 1 {
		t.Fatalf("expected 0 new LLM calls on cached re-run, got res=%+v calls=%d", res2, llmCalls-beforeCalls)
	}
}

func TestTranslationLanguageGuardLengthMismatchAndBodyUpgrade(t *testing.T) {
	// 1. French / German / Spanish MUST NOT be auto-skipped when target is English!
	if isAlreadyTargetLanguage("Le gouvernement français annonce un plan d'intelligence artificielle pour les chercheurs.", "en") {
		t.Fatalf("French text was falsely skipped as already English!")
	}
	if isAlreadyTargetLanguage("Die deutsche Regierung plant neue Investitionen in die Infrastruktur.", "en-US") {
		t.Fatalf("German text was falsely skipped as already English!")
	}
	if !isAlreadyTargetLanguage("This article explains how the new distributed scheduler works and why it is fast.", "en") {
		t.Fatalf("Genuine English text should be recognized as English")
	}
	// Short Kanji-only Japanese headline must NOT be falsely skipped as Chinese
	if isAlreadyTargetLanguage("東京都経済審議会発表", "zh-CN") {
		t.Fatalf("Kanji-only Japanese headline was falsely skipped as Chinese")
	}

	// 2. LLM array length mismatch must fall back cleanly without misaligning paragraphs!
	ctx := context.Background()
	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()
	vault := crypto.NewVault("tr-hardening-secret")
	svc := New(store, vault)
	svc.SetAllowPrivateNet(true)

	mockMisaligned := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Messages []struct {
				Content string `json:"content"`
			} `json:"messages"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		var inputs []string
		_ = json.Unmarshal([]byte(req.Messages[1].Content), &inputs)
		var outs []string
		if len(inputs) > 1 {
			// Deliberately return wrong array length on batch requests to force single-item safe fallback!
			outs = []string{"MERGED_WRONG_LEN"}
		} else {
			outs = []string{"[OK] " + inputs[0]}
		}
		rawArr, _ := json.Marshal(outs)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []map[string]any{{"message": map[string]string{"content": string(rawArr)}}},
		})
	}))
	defer mockMisaligned.Close()

	enc, hint, _ := svc.EncryptSecret(db.TranslatorSecret{APIKey: "sk-x"})
	tr := &db.Translator{Name: "Misalign LLM", Provider: db.TranslatorProviderLLM, BaseURL: mockMisaligned.URL + "/v1", EncryptedSecret: enc, APIKeyHint: hint, IsDefault: true}
	_ = store.CreateOrUpdateTranslator(ctx, tr)

	got, err := svc.TranslateBatch(ctx, tr, db.TranslatorSecret{APIKey: "sk-x"}, []string{"First para", "Second para"}, "zh-CN")
	if err != nil || len(got) != 2 || got[0] != "[OK] First para" || got[1] != "[OK] Second para" {
		t.Fatalf("expected safe single-item fallback alignment, got=%v err=%v", got, err)
	}

	// 3. Switching translate_body from false -> true must backfill body translations!
	src := &db.Source{Name: "BR Feed", URL: "https://br.example/rss", Enabled: true}
	_ = store.CreateSource(ctx, src, "initial")
	_, _ = store.UpsertItems(ctx, src.ID, []db.Item{{
		GUID: "br-1", CanonicalURL: "https://br.example/1",
		Title:       "Bare BR Article",
		Summary:     "Line one<br/>Line two",
		ContentHTML: `Line one with <a href="https://br.example/ref">link</a><br/>Second line of content`,
		ContentText: "Line one with link Second line of content",
		PublishedAt: time.Now().UTC(),
	}})
	_ = store.UpsertSourceTranslation(ctx, &db.SourceTranslation{
		SourceID: src.ID, Enabled: true, TranslatorID: tr.ID, TargetLang: "zh-CN", Mode: db.TranslationModeTranslatedOnly, TranslateBody: false,
	})
	if r1, err := svc.TranslateSourceItems(ctx, src.ID, 5, false); err != nil || r1.Translated != 1 {
		t.Fatalf("title-only translate failed: %+v %v", r1, err)
	}
	// Now enable translate_body=true: ListUntranslatedItemsForBody MUST pick up this item and backfill body!
	_ = store.UpsertSourceTranslation(ctx, &db.SourceTranslation{
		SourceID: src.ID, Enabled: true, TranslatorID: tr.ID, TargetLang: "zh-CN", Mode: db.TranslationModeTranslatedOnly, TranslateBody: true,
	})
	if r2, err := svc.TranslateSourceItems(ctx, src.ID, 5, false); err != nil || r2.Translated != 1 {
		t.Fatalf("expected translate_body false->true to backfill body, got %+v %v", r2, err)
	}
	items, _ := store.ListItemsBySource(ctx, src.ID, 5)
	cfgBody, _ := store.GetSourceTranslation(ctx, src.ID)
	applied, _ := store.ApplyTranslations(ctx, items, map[string]*db.SourceTranslation{src.ID: cfgBody})
	if !strings.Contains(applied[0].ContentHTML, "[OK] Second line of content") || !strings.Contains(applied[0].ContentHTML, `href="https://br.example/ref"`) {
		t.Fatalf("expected <br> body translated & link preserved, got: %s", applied[0].ContentHTML)
	}
}
