package ingest

import (
	"bytes"
	"encoding/xml"
	"fmt"
	"net/url"
	"strings"
)

// OPMLFeed represents a single RSS/Atom/JSON Feed entry extracted from an OPML document or URL list.
type OPMLFeed struct {
	Name        string `json:"name"`
	URL         string `json:"url"`
	SiteURL     string `json:"site_url,omitempty"`
	Description string `json:"description,omitempty"`
	Category    string `json:"category,omitempty"`
}

type opmlDocument struct {
	XMLName xml.Name `xml:"opml"`
	Body    struct {
		Outlines []opmlNode `xml:"outline"`
	} `xml:"body"`
}

type opmlNode struct {
	Text        string     `xml:"text,attr"`
	Title       string     `xml:"title,attr"`
	Description string     `xml:"description,attr"`
	Type        string     `xml:"type,attr"`
	XMLURL      string     `xml:"xmlUrl,attr"`
	XMLURLLower string     `xml:"xmlurl,attr"`
	URLAttr     string     `xml:"url,attr"`
	HTMLURL     string     `xml:"htmlUrl,attr"`
	HTMLURLLow  string     `xml:"htmlurl,attr"`
	Category    string     `xml:"category,attr"`
	Children    []opmlNode `xml:"outline"`
}

// ParseOPML parses an OPML 1.0/2.0 XML document (including nested category folders)
// into a deduplicated flat slice of RSS feed entries.
func ParseOPML(raw []byte) ([]OPMLFeed, error) {
	cleaned := normalizeFeedEncodingAndEntities(raw)
	if len(cleaned) == 0 {
		return nil, fmt.Errorf("OPML 内容为空")
	}
	var doc opmlDocument
	if err := xml.Unmarshal(cleaned, &doc); err != nil {
		// Retry once after escaping bare '&' entities commonly found in hand-edited OPML files.
		fixed := escapeBareXMLAmps(cleaned)
		if err2 := xml.Unmarshal(fixed, &doc); err2 != nil {
			return nil, fmt.Errorf("OPML XML 解析失败: %w", err)
		}
	}

	seen := make(map[string]bool)
	var out []OPMLFeed

	var walk func(nodes []opmlNode, folder string)
	walk = func(nodes []opmlNode, folder string) {
		for _, n := range nodes {
			feedURL := strings.TrimSpace(firstStr(n.XMLURL, n.XMLURLLower, n.URLAttr))
			label := strings.TrimSpace(firstStr(n.Title, n.Text))
			cat := strings.TrimSpace(firstStr(n.Category, folder))

			if feedURL != "" {
				if norm, ok := normalizeHTTPURL(feedURL); ok {
					key := strings.ToLower(strings.TrimRight(norm, "/"))
					if !seen[key] {
						seen[key] = true
						name := label
						if name == "" {
							name = hostLabel(norm)
						}
						siteURL := strings.TrimSpace(firstStr(n.HTMLURL, n.HTMLURLLow))
						out = append(out, OPMLFeed{
							Name:        name,
							URL:         norm,
							SiteURL:     siteURL,
							Description: strings.TrimSpace(n.Description),
							Category:    cat,
						})
					}
				}
			}

			if len(n.Children) > 0 {
				nextFolder := folder
				if feedURL == "" && label != "" {
					if nextFolder == "" {
						nextFolder = label
					} else {
						nextFolder = nextFolder + "/" + label
					}
				}
				walk(n.Children, nextFolder)
			}
		}
	}

	walk(doc.Body.Outlines, "")
	if len(out) == 0 {
		return nil, fmt.Errorf("未在 OPML 文件中找到有效的 RSS 订阅链接 (xmlUrl)")
	}
	return out, nil
}

// ParseFeedImportText parses either an OPML XML payload OR a newline-separated list of RSS URLs.
// Supported line formats:
//   - https://example.com/rss.xml
//   - Custom Title | https://example.com/rss.xml
//   - Custom Title, https://example.com/rss.xml
//   - # comment lines are ignored
func ParseFeedImportText(raw string) ([]OPMLFeed, string, error) {
	trimmed := strings.TrimSpace(strings.TrimPrefix(raw, "\ufeff"))
	if trimmed == "" {
		return nil, "", fmt.Errorf("请输入至少一个 RSS 链接或上传 OPML 文件")
	}

	lowerHead := strings.ToLower(trimmed[:min(len(trimmed), 512)])
	if strings.Contains(lowerHead, "<opml") || strings.Contains(lowerHead, "<outline") {
		feeds, err := ParseOPML([]byte(trimmed))
		return feeds, "opml", err
	}

	seen := make(map[string]bool)
	var out []OPMLFeed
	for _, rawLine := range strings.Split(trimmed, "\n") {
		line := strings.TrimSpace(rawLine)
		if line == "" || strings.HasPrefix(line, "#") || strings.HasPrefix(line, "//") {
			continue
		}
		name := ""
		urlPart := line
		if idx := strings.Index(line, "|"); idx >= 0 {
			left := strings.TrimSpace(line[:idx])
			right := strings.TrimSpace(line[idx+1:])
			if strings.Contains(right, "://") || strings.Contains(right, ".") {
				name = left
				urlPart = right
			}
		} else if idx := strings.Index(line, "http://"); idx > 0 {
			name = strings.TrimRight(strings.TrimSpace(line[:idx]), ",-:：\t ")
			urlPart = strings.TrimSpace(line[idx:])
		} else if idx := strings.Index(line, "https://"); idx > 0 {
			name = strings.TrimRight(strings.TrimSpace(line[:idx]), ",-:：\t ")
			urlPart = strings.TrimSpace(line[idx:])
		}

		// Strip surrounding angle brackets or quotes if pasted from Markdown / emails.
		urlPart = strings.Trim(urlPart, "<>\"'` ")
		if sp := strings.IndexAny(urlPart, " \t"); sp > 0 {
			urlPart = urlPart[:sp]
		}
		norm, ok := normalizeHTTPURL(urlPart)
		if !ok {
			continue
		}
		key := strings.ToLower(strings.TrimRight(norm, "/"))
		if seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, OPMLFeed{
			Name: name,
			URL:  norm,
		})
	}
	if len(out) == 0 {
		return nil, "urls", fmt.Errorf("未识别到有效的 http/https RSS 链接")
	}
	return out, "urls", nil
}

func normalizeHTTPURL(raw string) (string, bool) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", false
	}
	if !strings.Contains(raw, "://") {
		if strings.Contains(raw, ".") && !strings.ContainsAny(raw, " \t\r\n") {
			raw = "https://" + raw
		} else {
			return "", false
		}
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", false
	}
	scheme := strings.ToLower(u.Scheme)
	if (scheme != "http" && scheme != "https") || u.Host == "" {
		return "", false
	}
	return u.String(), true
}

func hostLabel(raw string) string {
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return raw
	}
	return u.Host
}

func firstStr(vals ...string) string {
	for _, v := range vals {
		if strings.TrimSpace(v) != "" {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

// Keep bytes package imported for callers/extensions.
var _ = bytes.TrimSpace
