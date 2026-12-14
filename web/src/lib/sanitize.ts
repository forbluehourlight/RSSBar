const READER_DROP_SUBTREE = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'APPLET',
  'FRAME',
  'FRAMESET',
  'SVG',
  'MATH',
  'FORM',
  'INPUT',
  'BUTTON',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'LINK',
  'META',
  'BASE',
  'NOSCRIPT',
  'TEMPLATE',
])

const READER_ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'HR',
  'DIV',
  'SPAN',
  'SECTION',
  'ARTICLE',
  'HEADER',
  'FOOTER',
  'MAIN',
  'ASIDE',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'S',
  'DEL',
  'INS',
  'MARK',
  'SMALL',
  'SUB',
  'SUP',
  'CODE',
  'PRE',
  'KBD',
  'SAMP',
  'VAR',
  'ABBR',
  'CITE',
  'Q',
  'TIME',
  'BLOCKQUOTE',
  'UL',
  'OL',
  'LI',
  'DL',
  'DT',
  'DD',
  'A',
  'IMG',
  'FIGURE',
  'FIGCAPTION',
  'PICTURE',
  'SOURCE',
  'VIDEO',
  'AUDIO',
  'TABLE',
  'THEAD',
  'TBODY',
  'TFOOT',
  'TR',
  'TH',
  'TD',
  'CAPTION',
  'COLGROUP',
  'COL',
  'DETAILS',
  'SUMMARY',
])

export function safeHref(raw?: string | null): string {
  const s = String(raw || '').trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s) || /^mailto:/i.test(s)) return s
  if (s.startsWith('/') && !s.startsWith('//')) return s
  return ''
}

export function safeMediaURL(raw?: string | null): string {
  const s = String(raw || '').trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  if (s.startsWith('/') && !s.startsWith('//')) return s
  return ''
}

export function hostOf(raw?: string): string {
  if (!raw) return ''
  try {
    return new URL(raw).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function sanitizeReaderHTML(rawHtml?: string | null): string {
  if (!rawHtml) return ''
  try {
    const doc = new DOMParser().parseFromString(String(rawHtml), 'text/html')
    const walk = (node: ParentNode) => {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.COMMENT_NODE) {
          child.remove()
          continue
        }
        if (child.nodeType !== Node.ELEMENT_NODE) continue
        const el = child as Element
        const tag = el.tagName.toUpperCase()
        if (READER_DROP_SUBTREE.has(tag)) {
          el.remove()
          continue
        }
        walk(el)
        if (!READER_ALLOWED_TAGS.has(tag)) {
          while (el.firstChild) node.insertBefore(el.firstChild, el)
          el.remove()
          continue
        }

        const kept: Record<string, string> = {}
        const rawClass = el.getAttribute('class') || ''
        const safeClasses = rawClass
          .split(/\s+/)
          .filter((c) => c === 'rssbar-tr-bi' || c.startsWith('rssbar-tr-'))
        if (safeClasses.length) kept.class = safeClasses.join(' ')

        if (tag === 'A') {
          const href = safeHref(el.getAttribute('href'))
          if (href) kept.href = href
          const title = el.getAttribute('title')
          if (title) kept.title = title
          kept.target = '_blank'
          kept.rel = 'noopener noreferrer'
        } else if (tag === 'IMG') {
          const src = safeMediaURL(el.getAttribute('src'))
          if (src) kept.src = src
          const alt = el.getAttribute('alt')
          if (alt !== null) kept.alt = alt
          const title = el.getAttribute('title')
          if (title) kept.title = title
          kept.loading = 'lazy'
          kept.referrerpolicy = 'no-referrer'
        } else if (tag === 'VIDEO' || tag === 'AUDIO') {
          const src = safeMediaURL(el.getAttribute('src'))
          if (src) kept.src = src
          const poster = safeMediaURL(el.getAttribute('poster'))
          if (poster) kept.poster = poster
          kept.controls = ''
          kept.preload = 'none'
          kept.referrerpolicy = 'no-referrer'
        } else if (tag === 'SOURCE') {
          const src = safeMediaURL(el.getAttribute('src'))
          if (src) kept.src = src
          const type = el.getAttribute('type')
          if (type) kept.type = type
        } else if (tag === 'TIME') {
          const dt = el.getAttribute('datetime')
          if (dt) kept.datetime = dt
        } else if (tag === 'TD' || tag === 'TH') {
          const cs = el.getAttribute('colspan')
          const rs = el.getAttribute('rowspan')
          if (cs && /^\d{1,2}$/.test(cs)) kept.colspan = cs
          if (rs && /^\d{1,2}$/.test(rs)) kept.rowspan = rs
        } else if (tag === 'ABBR') {
          const title = el.getAttribute('title')
          if (title) kept.title = title
        } else if (tag === 'DETAILS' && el.hasAttribute('open')) {
          kept.open = ''
        }

        for (const attr of Array.from(el.attributes)) {
          el.removeAttribute(attr.name)
        }
        for (const [k, v] of Object.entries(kept)) {
          el.setAttribute(k, v)
        }
      }
    }
    walk(doc.body)
    return doc.body.innerHTML
  } catch {
    const div = document.createElement('div')
    div.textContent = String(rawHtml)
    return `<p>${div.innerHTML}</p>`
  }
}

export function hideBrokenImage(img: HTMLImageElement) {
  const parent = img.parentElement
  img.remove()
  if (parent && /^(P|FIGURE|PICTURE)$/i.test(parent.tagName)) {
    const text = (parent.textContent || '').trim()
    if (!text && !parent.querySelector('img, video, audio, iframe, a')) {
      parent.remove()
    }
  }
}
