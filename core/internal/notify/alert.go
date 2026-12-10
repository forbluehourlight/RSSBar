package notify

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Alerter dispatches deduplicated HITL (Human-in-the-Loop) alerts via webhook
// whenever a walled-garden social platform's BYOC Cookie/Token expires.
// Payload includes `text`, `content`, and `msg_type`/`content` keys for broad compatibility
// with Discord, Slack, Feishu, DingTalk, n8n, Bark, and custom receivers.
type Alerter struct {
	webhookURL string
	client     *http.Client
	mu         sync.Mutex
	lastSent   map[string]time.Time
	cooldown   time.Duration
}

func NewAlerter(webhookURL string) *Alerter {
	return &Alerter{
		webhookURL: strings.TrimSpace(webhookURL),
		client:     &http.Client{Timeout: 8 * time.Second},
		lastSent:   make(map[string]time.Time),
		cooldown:   6 * time.Hour,
	}
}

func (a *Alerter) Enabled() bool {
	return a != nil && a.webhookURL != ""
}

// NotifyAuthExpired fires a rate-limited webhook alert requesting the user to refresh cookies via Edge Companion.
func (a *Alerter) NotifyAuthExpired(ctx context.Context, sourceID, sourceName, domain, detail string) {
	if !a.Enabled() {
		return
	}
	a.mu.Lock()
	if last, ok := a.lastSent[sourceID]; ok && time.Since(last) < a.cooldown {
		a.mu.Unlock()
		return
	}
	a.lastSent[sourceID] = time.Now()
	a.mu.Unlock()

	msg := fmt.Sprintf("[RSSBar HITL] 订阅源「%s」(%s) 登录态已过期，已自动暂停轮询。请打开浏览器登录 %s 并点击 Edge Companion 扩展一键同步 Cookie 即可自动恢复。\n详情: %s",
		sourceName, domain, domain, detail)

	payload := map[string]any{
		"event":       "auth_expired",
		"source_id":   sourceID,
		"source_name": sourceName,
		"domain":      domain,
		"detail":      detail,
		"text":        msg, // Slack / generic
		"content":     msg, // Discord / generic
		"msg_type":    "text",
		"timestamp":   time.Now().UTC().Format(time.RFC3339),
	}
	raw, _ := json.Marshal(payload)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, a.webhookURL, bytes.NewReader(raw))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := a.client.Do(req)
	if err != nil {
		log.Printf("[notify] HITL alert webhook failed: %v", err)
		return
	}
	_ = resp.Body.Close()
}
