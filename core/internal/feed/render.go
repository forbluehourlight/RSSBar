package feed

import (
	"bytes"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"strings"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
)

// Meta carries feed-level metadata for rendering RSS 2.0, Atom 1.0, or JSON Feed 1.1.
type Meta struct {
	Title       string
	Description string
	SiteURL     string
	FeedURL     string
	IconURL     string
	ProxyMedia  bool
}

// --- RSS 2.0 ---

type rssDoc struct {
	XMLName xml.Name   `xml:"rss"`
	Version string     `xml:"version,attr"`
	Content string     `xml:"xmlns:content,attr"`
	DC      string     `xml:"xmlns:dc,attr"`
	Atom    string     `xml:"xmlns:atom,attr"`
	Channel rssChannel `xml:"channel"`
}

type rssAtomLink struct {
	Href string `xml:"href,attr"`
	Rel  string `xml:"rel,attr"`
	Type string `xml:"type,attr"`
}

type rssChannel struct {
	Title         string      `xml:"title"`
	Link          string      `xml:"link"`
	Description   string      `xml:"description"`
	Generator     string      `xml:"generator"`
	LastBuildDate string      `xml:"lastBuildDate"`
	AtomLink      rssAtomLink `xml:"atom:link"`
	Items         []rssItem   `xml:"item"`
}

type rssCDATA struct {
	Text string `xml:",cdata"`
}

type rssGUID struct {
	IsPermaLink bool   `xml:"isPermaLink,attr"`
	Value       string `xml:",chardata"`
}

type rssEnclosure struct {
	URL    string `xml:"url,attr"`
	Length string `xml:"length,attr"`
	Type   string `xml:"type,attr"`
}

type rssItem struct {
	Title          string        `xml:"title"`
	Link           string        `xml:"link"`
	GUID           rssGUID       `xml:"guid"`
	PubDate        string        `xml:"pubDate"`
	Creator        string        `xml:"dc:creator,omitempty"`
	Description    *rssCDATA     `xml:"description,omitempty"`
	ContentEncoded *rssCDATA     `xml:"content:encoded,omitempty"`
	Categories     []string      `xml:"category,omitempty"`
	Enclosure      *rssEnclosure `xml:"enclosure,omitempty"`
}

// RenderRSS2 renders items into a standards-compliant RSS 2.0 XML document.
func RenderRSS2(meta Meta, items []db.Item, proxy *media.Proxy) ([]byte, error) {
	items = media.CleanItemsImagesStatic(items, proxy)
	now := time.Now().UTC()
	outItems := make([]rssItem, 0, len(items))
	for _, it := range items {
		bodyHTML := resolveBodyHTML(it, meta.ProxyMedia, proxy)
		desc := it.Summary
		if desc == "" {
			desc = bodyHTML
		} else if meta.ProxyMedia && proxy != nil {
			desc = proxy.RewriteHTML(desc, it.CanonicalURL)
		}
		ri := rssItem{
			Title:      sanitizeXML(it.Title),
			Link:       sanitizeXML(it.CanonicalURL),
			GUID:       rssGUID{IsPermaLink: strings.HasPrefix(it.GUID, "http"), Value: sanitizeXML(it.GUID)},
			PubDate:    it.PublishedAt.UTC().Format(time.RFC1123Z),
			Creator:    sanitizeXML(it.Author),
			Categories: sanitizeXMLSlice(it.Categories),
		}
		if desc != "" {
			ri.Description = &rssCDATA{Text: sanitizeXML(desc)}
		}
		if bodyHTML != "" {
			ri.ContentEncoded = &rssCDATA{Text: sanitizeXML(bodyHTML)}
		}
		encURL := it.EnclosureURL
		encType := it.EnclosureType
		if encURL == "" && it.ImageURL != "" {
			encURL = it.ImageURL
			encType = media.InferImageMIME(encURL)
		}
		if encURL != "" {
			if meta.ProxyMedia && proxy != nil {
				encURL = proxy.BuildProxyURL(encURL, it.CanonicalURL)
			}
			if encType == "" {
				encType = "application/octet-stream"
			}
			ri.Enclosure = &rssEnclosure{URL: encURL, Length: "0", Type: encType}
		}
		outItems = append(outItems, ri)
	}

	siteURL := meta.SiteURL
	if siteURL == "" {
		siteURL = meta.FeedURL
	}
	doc := rssDoc{
		Version: "2.0",
		Content: "http://purl.org/rss/1.0/modules/content/",
		DC:      "http://purl.org/dc/elements/1.1/",
		Atom:    "http://www.w3.org/2005/Atom",
		Channel: rssChannel{
			Title:         sanitizeXML(meta.Title),
			Link:          sanitizeXML(siteURL),
			Description:   sanitizeXML(meta.Description),
			Generator:     "RSSBar NextGen Adaptive RSS Core",
			LastBuildDate: now.Format(time.RFC1123Z),
			AtomLink: rssAtomLink{
				Href: meta.FeedURL,
				Rel:  "self",
				Type: "application/rss+xml",
			},
			Items: outItems,
		},
	}

	var buf bytes.Buffer
	buf.WriteString(xml.Header)
	enc := xml.NewEncoder(&buf)
	enc.Indent("", "  ")
	if err := enc.Encode(doc); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// --- Atom 1.0 ---

type atomFeed struct {
	XMLName   xml.Name    `xml:"feed"`
	Xmlns     string      `xml:"xmlns,attr"`
	Title     string      `xml:"title"`
	Subtitle  string      `xml:"subtitle,omitempty"`
	ID        string      `xml:"id"`
	Updated   string      `xml:"updated"`
	Generator string      `xml:"generator"`
	Links     []atomLink  `xml:"link"`
	Entries   []atomEntry `xml:"entry"`
}

type atomLink struct {
	Href string `xml:"href,attr"`
	Rel  string `xml:"rel,attr,omitempty"`
	Type string `xml:"type,attr,omitempty"`
}

type atomAuthor struct {
	Name string `xml:"name"`
}

type atomContent struct {
	Type string `xml:"type,attr"`
	Body string `xml:",cdata"`
}

type atomSummary struct {
	Type string `xml:"type,attr,omitempty"`
	Body string `xml:",chardata"`
}

type atomEntry struct {
	Title   string       `xml:"title"`
	ID      string       `xml:"id"`
	Link    *atomLink    `xml:"link,omitempty"`
	Updated string       `xml:"updated"`
	Author  *atomAuthor  `xml:"author,omitempty"`
	Summary *atomSummary `xml:"summary,omitempty"`
	Content *atomContent `xml:"content,omitempty"`
}

// RenderAtom renders items into an Atom 1.0 XML document.
func RenderAtom(meta Meta, items []db.Item, proxy *media.Proxy) ([]byte, error) {
	items = media.CleanItemsImagesStatic(items, proxy)
	updated := time.Now().UTC()
	if len(items) > 0 && !items[0].PublishedAt.IsZero() {
		updated = items[0].PublishedAt.UTC()
	}
	entries := make([]atomEntry, 0, len(items))
	for _, it := range items {
		bodyHTML := resolveBodyHTML(it, meta.ProxyMedia, proxy)
		e := atomEntry{
			Title:   sanitizeXML(it.Title),
			ID:      sanitizeXML(it.GUID),
			Updated: it.PublishedAt.UTC().Format(time.RFC3339),
		}
		if sum := strings.TrimSpace(it.Summary); sum != "" {
			sumType := "text"
			if strings.Contains(sum, "<") && strings.Contains(sum, ">") {
				sumType = "html"
				if meta.ProxyMedia && proxy != nil {
					sum = proxy.RewriteHTML(sum, it.CanonicalURL)
				}
			}
			e.Summary = &atomSummary{Type: sumType, Body: sanitizeXML(sum)}
		}
		if it.CanonicalURL != "" {
			e.Link = &atomLink{Href: sanitizeXML(it.CanonicalURL), Rel: "alternate", Type: "text/html"}
		}
		if it.Author != "" {
			e.Author = &atomAuthor{Name: sanitizeXML(it.Author)}
		}
		if bodyHTML != "" {
			e.Content = &atomContent{Type: "html", Body: sanitizeXML(bodyHTML)}
		}
		entries = append(entries, e)
	}

	links := []atomLink{{Href: meta.FeedURL, Rel: "self", Type: "application/atom+xml"}}
	if meta.SiteURL != "" {
		links = append(links, atomLink{Href: meta.SiteURL, Rel: "alternate", Type: "text/html"})
	}
	doc := atomFeed{
		Xmlns:     "http://www.w3.org/2005/Atom",
		Title:     sanitizeXML(meta.Title),
		Subtitle:  sanitizeXML(meta.Description),
		ID:        sanitizeXML(meta.FeedURL),
		Updated:   updated.Format(time.RFC3339),
		Generator: "RSSBar NextGen Adaptive RSS Core",
		Links:     links,
		Entries:   entries,
	}
	var buf bytes.Buffer
	buf.WriteString(xml.Header)
	enc := xml.NewEncoder(&buf)
	enc.Indent("", "  ")
	if err := enc.Encode(doc); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// --- JSON Feed 1.1 ---

type jsonFeedAuthor struct {
	Name string `json:"name"`
}

type jsonFeedAttachment struct {
	URL      string `json:"url"`
	MimeType string `json:"mime_type"`
}

type jsonFeedItem struct {
	ID            string               `json:"id"`
	URL           string               `json:"url,omitempty"`
	Title         string               `json:"title,omitempty"`
	Summary       string               `json:"summary,omitempty"`
	ContentHTML   string               `json:"content_html,omitempty"`
	ContentText   string               `json:"content_text,omitempty"`
	Image         string               `json:"image,omitempty"`
	DatePublished string               `json:"date_published,omitempty"`
	Authors       []jsonFeedAuthor     `json:"authors,omitempty"`
	Tags          []string             `json:"tags,omitempty"`
	Attachments   []jsonFeedAttachment `json:"attachments,omitempty"`
}

type jsonFeedDoc struct {
	Version     string         `json:"version"`
	Title       string         `json:"title"`
	HomePageURL string         `json:"home_page_url,omitempty"`
	FeedURL     string         `json:"feed_url,omitempty"`
	Description string         `json:"description,omitempty"`
	Icon        string         `json:"icon,omitempty"`
	Items       []jsonFeedItem `json:"items"`
}

// RenderJSONFeed renders items into a JSON Feed 1.1 document.
func RenderJSONFeed(meta Meta, items []db.Item, proxy *media.Proxy) ([]byte, error) {
	items = media.CleanItemsImagesStatic(items, proxy)
	jfItems := make([]jsonFeedItem, 0, len(items))
	for _, it := range items {
		bodyHTML := resolveBodyHTML(it, meta.ProxyMedia, proxy)
		img := it.ImageURL
		if img != "" && meta.ProxyMedia && proxy != nil {
			img = proxy.BuildProxyURL(img, it.CanonicalURL)
		}
		jfi := jsonFeedItem{
			ID:            it.GUID,
			URL:           it.CanonicalURL,
			Title:         it.Title,
			Summary:       it.Summary,
			ContentHTML:   bodyHTML,
			ContentText:   it.ContentText,
			Image:         img,
			DatePublished: it.PublishedAt.UTC().Format(time.RFC3339),
			Tags:          it.Categories,
		}
		if it.Author != "" {
			jfi.Authors = []jsonFeedAuthor{{Name: it.Author}}
		}
		if it.EnclosureURL != "" {
			eu := it.EnclosureURL
			if meta.ProxyMedia && proxy != nil {
				eu = proxy.BuildProxyURL(eu, it.CanonicalURL)
			}
			et := it.EnclosureType
			if et == "" {
				et = "application/octet-stream"
			}
			jfi.Attachments = []jsonFeedAttachment{{URL: eu, MimeType: et}}
		}
		jfItems = append(jfItems, jfi)
	}
	doc := jsonFeedDoc{
		Version:     "https://jsonfeed.org/version/1.1",
		Title:       meta.Title,
		HomePageURL: meta.SiteURL,
		FeedURL:     meta.FeedURL,
		Description: meta.Description,
		Icon:        meta.IconURL,
		Items:       jfItems,
	}
	return json.MarshalIndent(doc, "", "  ")
}

// --- OPML 2.0 ---

type opmlDoc struct {
	XMLName xml.Name `xml:"opml"`
	Version string   `xml:"version,attr"`
	Head    opmlHead `xml:"head"`
	Body    opmlBody `xml:"body"`
}

type opmlHead struct {
	Title       string `xml:"title"`
	DateCreated string `xml:"dateCreated"`
}

type opmlBody struct {
	Outlines []opmlOutline `xml:"outline"`
}

type opmlOutline struct {
	Text    string `xml:"text,attr"`
	Title   string `xml:"title,attr"`
	Type    string `xml:"type,attr"`
	XMLURL  string `xml:"xmlUrl,attr"`
	HTMLURL string `xml:"htmlUrl,attr,omitempty"`
}

// RenderOPML exports all sources & virtual feeds into an OPML 2.0 file.
func RenderOPML(publicURL string, sources []db.Source, vfeeds []db.VirtualFeed) ([]byte, error) {
	base := strings.TrimRight(publicURL, "/")
	outlines := make([]opmlOutline, 0, len(sources)+len(vfeeds))
	for _, s := range sources {
		outlines = append(outlines, opmlOutline{
			Text:    s.Name,
			Title:   s.Name,
			Type:    "rss",
			XMLURL:  fmt.Sprintf("%s/feeds/%s.xml", base, s.Slug),
			HTMLURL: s.SiteURL,
		})
	}
	for _, vf := range vfeeds {
		outlines = append(outlines, opmlOutline{
			Text:   "[Virtual] " + vf.Name,
			Title:  vf.Name,
			Type:   "rss",
			XMLURL: fmt.Sprintf("%s/vfeeds/%s.xml", base, vf.Slug),
		})
	}
	doc := opmlDoc{
		Version: "2.0",
		Head: opmlHead{
			Title:       "RSSBar Subscriptions",
			DateCreated: time.Now().UTC().Format(time.RFC1123Z),
		},
		Body: opmlBody{Outlines: outlines},
	}
	var buf bytes.Buffer
	buf.WriteString(xml.Header)
	enc := xml.NewEncoder(&buf)
	enc.Indent("", "  ")
	if err := enc.Encode(doc); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func resolveBodyHTML(it db.Item, proxyMedia bool, proxy *media.Proxy) string {
	html := it.ContentHTML
	if html == "" {
		html = it.Summary
	}
	if html != "" && proxyMedia && proxy != nil {
		html = proxy.RewriteHTML(html, it.CanonicalURL)
	}
	return html
}

// sanitizeXML removes control runes illegal in XML 1.0 (0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F)
// so strict RSS/Atom readers never reject a feed due to dirty upstream text.
func sanitizeXML(s string) string {
	if s == "" {
		return ""
	}
	return strings.Map(func(r rune) rune {
		if r == 0x09 || r == 0x0A || r == 0x0D || (r >= 0x20 && r <= 0xD7FF) || (r >= 0xE000 && r <= 0xFFFD) || (r >= 0x10000 && r <= 0x10FFFF) {
			return r
		}
		return -1
	}, s)
}

func sanitizeXMLSlice(in []string) []string {
	if len(in) == 0 {
		return nil
	}
	out := make([]string, 0, len(in))
	for _, s := range in {
		if c := sanitizeXML(s); c != "" {
			out = append(out, c)
		}
	}
	return out
}
