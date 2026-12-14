package api

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
)

func (s *Server) handleListTranslators(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.ListTranslators(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"translators": list})
}

type upsertTranslatorInput struct {
	ID                string `json:"id"`
	Name              string `json:"name"`
	Provider          string `json:"provider"` // llm | deepl | google | azure
	BaseURL           string `json:"base_url"`
	Model             string `json:"model"`
	APIKey            string `json:"api_key"`
	Region            string `json:"region"`
	DefaultTargetLang string `json:"default_target_lang"`
	SystemPrompt      string `json:"system_prompt"`
	IsDefault         bool   `json:"is_default"`
}

func (s *Server) handleUpsertTranslator(w http.ResponseWriter, r *http.Request) {
	var in upsertTranslatorInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	in.Provider = strings.ToLower(strings.TrimSpace(in.Provider))
	if in.Name == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "翻译引擎名称不能为空"})
		return
	}
	switch in.Provider {
	case db.TranslatorProviderLLM, db.TranslatorProviderDeepL, db.TranslatorProviderGoogle, db.TranslatorProviderAzure:
	default:
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "不支持的翻译引擎类型（支持 llm / deepl / google / azure）"})
		return
	}

	var encSecret, keyHint string
	trimmedID := strings.TrimSpace(in.ID)
	inKey := strings.TrimSpace(in.APIKey)
	inRegion := strings.TrimSpace(in.Region)
	if inKey != "" || inRegion != "" {
		// When updating an existing translator (e.g. Azure key or region only), merge over existing decrypted secret
		// so editing one field never silently wipes the other!
		mergedSec := db.TranslatorSecret{APIKey: inKey, Region: inRegion}
		if trimmedID != "" {
			if existing, gErr := s.store.GetTranslator(r.Context(), trimmedID); gErr == nil && existing != nil && existing.EncryptedSecret != "" {
				if oldSec, dErr := s.translator.DecryptSecret(existing.EncryptedSecret); dErr == nil {
					if mergedSec.APIKey == "" {
						mergedSec.APIKey = oldSec.APIKey
					}
					if mergedSec.Region == "" {
						mergedSec.Region = oldSec.Region
					}
				}
			}
		}
		var err error
		encSecret, keyHint, err = s.translator.EncryptSecret(mergedSec)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "加密 API 密钥失败: " + err.Error()})
			return
		}
	}

	tr := &db.Translator{
		ID:                trimmedID,
		Name:              in.Name,
		Provider:          in.Provider,
		BaseURL:           strings.TrimSpace(in.BaseURL),
		Model:             strings.TrimSpace(in.Model),
		EncryptedSecret:   encSecret,
		APIKeyHint:        keyHint,
		DefaultTargetLang: firstNonEmpty(in.DefaultTargetLang, "zh-CN"),
		SystemPrompt:      strings.TrimSpace(in.SystemPrompt),
		IsDefault:         in.IsDefault,
	}
	if err := s.store.CreateOrUpdateTranslator(r.Context(), tr); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"translator": tr})
}

func (s *Server) handleSetDefaultTranslator(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	if err := s.store.SetDefaultTranslator(r.Context(), id); err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleDeleteTranslator(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	if err := s.store.DeleteTranslator(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (s *Server) handleTestTranslator(w http.ResponseWriter, r *http.Request) {
	var in struct {
		TranslatorID string `json:"translator_id"`
		Provider     string `json:"provider"`
		BaseURL      string `json:"base_url"`
		Model        string `json:"model"`
		APIKey       string `json:"api_key"`
		Region       string `json:"region"`
		TargetLang   string `json:"target_lang"`
		SampleText   string `json:"sample_text"`
		SystemPrompt string `json:"system_prompt"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}

	var tr *db.Translator
	var sec db.TranslatorSecret

	if strings.TrimSpace(in.TranslatorID) != "" {
		saved, err := s.store.GetTranslator(r.Context(), strings.TrimSpace(in.TranslatorID))
		if err != nil || saved == nil {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "未找到指定的翻译引擎"})
			return
		}
		tr = saved
		sec, err = s.translator.DecryptSecret(saved.EncryptedSecret)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "解密凭据失败"})
			return
		}
		// Prevent SSRF/credential exfiltration: never send a saved API key to a different overridden BaseURL.
		overrideURL := strings.TrimSpace(in.BaseURL)
		if overrideURL != "" && !strings.EqualFold(overrideURL, strings.TrimSpace(saved.BaseURL)) && strings.TrimSpace(in.APIKey) == "" && sec.APIKey != "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "修改已有翻译引擎的接口地址时，请重新提供 API Key 以防止凭据发送到未验证地址"})
			return
		}
		// Allow safe inline overrides when editing an existing translator
		if strings.TrimSpace(in.APIKey) != "" {
			sec.APIKey = strings.TrimSpace(in.APIKey)
		}
		if strings.TrimSpace(in.Region) != "" {
			sec.Region = strings.TrimSpace(in.Region)
		}
		if overrideURL != "" {
			tr.BaseURL = overrideURL
		}
		if strings.TrimSpace(in.Model) != "" {
			tr.Model = strings.TrimSpace(in.Model)
		}
	} else {
		prov := strings.ToLower(strings.TrimSpace(in.Provider))
		if prov == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "provider or translator_id is required"})
			return
		}
		tr = &db.Translator{
			Name:              "test",
			Provider:          prov,
			BaseURL:           strings.TrimSpace(in.BaseURL),
			Model:             strings.TrimSpace(in.Model),
			DefaultTargetLang: firstNonEmpty(in.TargetLang, "zh-CN"),
			SystemPrompt:      strings.TrimSpace(in.SystemPrompt),
		}
		sec = db.TranslatorSecret{
			APIKey: strings.TrimSpace(in.APIKey),
			Region: strings.TrimSpace(in.Region),
		}
	}

	res := s.translator.TestTranslator(r.Context(), tr, sec, in.SampleText, in.TargetLang)
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleUpdateSourceTranslation(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	src, err := s.store.GetSource(r.Context(), id)
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	var in struct {
		Enabled       bool   `json:"enabled"`
		TranslatorID  string `json:"translator_id"`
		TargetLang    string `json:"target_lang"`
		Mode          string `json:"mode"` // bilingual | translated_only
		TranslateBody *bool  `json:"translate_body"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	trBody := true
	if in.TranslateBody != nil {
		trBody = *in.TranslateBody
	}
	cfg := &db.SourceTranslation{
		SourceID:      src.ID,
		Enabled:       in.Enabled,
		TranslatorID:  strings.TrimSpace(in.TranslatorID),
		TargetLang:    firstNonEmpty(in.TargetLang, "zh-CN"),
		Mode:          db.NormalizeTranslationMode(in.Mode),
		TranslateBody: trBody,
	}
	if err := s.store.UpsertSourceTranslation(r.Context(), cfg); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"translation": cfg})
}

func (s *Server) handleTriggerSourceTranslate(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	src, err := s.store.GetSource(r.Context(), id)
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	var in struct {
		Limit int  `json:"limit"`
		Force bool `json:"force"`
	}
	_ = json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in)
	if in.Limit <= 0 || in.Limit > 30 {
		in.Limit = 15
	}
	res, err := s.translator.TranslateSourceItems(r.Context(), src.ID, in.Limit, in.Force)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, res)
}
