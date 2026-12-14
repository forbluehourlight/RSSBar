import type { PreviewItem, VisualFieldKey, VisualFieldRule } from './types'

export interface VisualFieldMeta {
  label: string
  color: string
  bg: string
  hud: string
}

export const VS_FIELD_META: Record<VisualFieldKey, VisualFieldMeta> = {
  title: {
    label: '标题',
    color: '#2563eb',
    bg: 'rgba(37, 99, 235, 0.14)',
    hud: '点击网页中任意一条文章标题，自动框选全部同类条目。',
  },
  summary: {
    label: '简介',
    color: '#059669',
    bg: 'rgba(5, 150, 105, 0.12)',
    hud: '点击条目内的摘要或正文片段。',
  },
  image: {
    label: '图片',
    color: '#7c3aed',
    bg: 'rgba(124, 58, 237, 0.12)',
    hud: '点击条目内的封面图或配图。',
  },
  published_at: {
    label: '日期',
    color: '#d97706',
    bg: 'rgba(217, 119, 6, 0.12)',
    hud: '点击条目内的发布日期或时间。',
  },
  author: {
    label: '作者',
    color: '#0891b2',
    bg: 'rgba(8, 145, 178, 0.12)',
    hud: '点击条目内的作者或来源名。',
  },
  link: {
    label: '链接',
    color: '#e11d48',
    bg: 'rgba(225, 29, 72, 0.12)',
    hud: '默认跟随标题链接；点击任意条目链接可单独指定。',
  },
}

export const VS_FIELD_ORDER: VisualFieldKey[] = ['title', 'summary', 'image', 'published_at', 'author', 'link']

export interface ContainerCandidate {
  selector: string
  element: Element
  count: number
  relTitle: string
  score: number
  depth: number
}

const VS_HASH_CLASS_RE = /^(?:css|sc|jsx|styled|_)[-_]?[a-z0-9]{4,}$|^[a-z]{1,2}[0-9a-f]{5,}$/i
const VS_UTILITY_CLASS_RE =
  /^(?:flex|grid|block|inline|hidden|relative|absolute|fixed|sticky|container|wrapper|row|col|clearfix|m[trblxy]?-\d|p[trblxy]?-\d|w-|h-|min-|max-|text-|bg-|border|rounded|shadow|gap-|space-|items-|justify-|overflow-|z-|hover|focus|active|selected|first|last|odd|even|open|closed|dark|light|group|peer|rssbar-)/i
const VS_ITEM_HINT_RE =
  /(?:item|card|post|entry|article|story|athing|box-row|list-item|news|feed|result|topic|thread|paper|blog|update)/i
const VS_VALID_IDENT_RE = /^[A-Za-z_-][A-Za-z0-9_-]*$/

export function vsSafeQueryAll(root: ParentNode | null, sel?: string): Element[] {
  if (!root || !sel) return []
  try {
    return Array.from(root.querySelectorAll(sel))
  } catch {
    return []
  }
}

export function vsSafeQueryOne(root: Element | null, sel?: string): Element | null {
  if (!root) return null
  const s = String(sel || '').trim()
  if (!s || s === '.' || s === ':scope') return root
  try {
    return root.querySelector(s)
  } catch {
    return null
  }
}

function vsSemanticClasses(el: Element | null): string[] {
  if (!el || !el.classList) return []
  const out: string[] = []
  for (const c of Array.from(el.classList)) {
    if (!VS_VALID_IDENT_RE.test(c)) continue
    if (VS_HASH_CLASS_RE.test(c) || VS_UTILITY_CLASS_RE.test(c)) continue
    out.push(c)
  }
  out.sort((a, b) => (VS_ITEM_HINT_RE.test(b) ? 1 : 0) - (VS_ITEM_HINT_RE.test(a) ? 1 : 0))
  return out
}

function vsClosestSignificantParent(el: Element | null): Element | null {
  let p = el ? el.parentElement : null
  while (p && /^(tbody|thead|tfoot)$/i.test(p.tagName)) {
    p = p.parentElement
  }
  return p
}

export function vsBuildRelativeSelector(container: Element | null, target: Element | null): string {
  if (!container || !target) return ''
  if (target === container) return '.'

  const tag = target.tagName.toLowerCase()
  const cls = vsSemanticClasses(target)

  if (cls.length) {
    const c1 = `${tag}.${cls[0]}`
    if (vsSafeQueryOne(container, c1) === target) return c1
    if (cls.length > 1) {
      const c2 = `${tag}.${cls[0]}.${cls[1]}`
      if (vsSafeQueryOne(container, c2) === target) return c2
    }
  }

  const p = vsClosestSignificantParent(target)
  if (p && p !== container && container.contains(p)) {
    const pTag = p.tagName.toLowerCase()
    const pCls = vsSemanticClasses(p)
    if (pCls.length) {
      const comb = p === target.parentElement ? ' > ' : ' '
      const cand = `${pTag}.${pCls[0]}${comb}${cls.length ? `${tag}.${cls[0]}` : tag}`
      if (vsSafeQueryOne(container, cand) === target) return cand
    }
    if (/^h[1-6]$/.test(pTag)) {
      const cand = `${pTag} ${tag}`
      if (vsSafeQueryOne(container, cand) === target) return cand
    }
  }

  if (vsSafeQueryOne(container, tag) === target) return tag

  const parts: string[] = []
  let cur: Element | null = target
  let guard = 0
  while (cur && cur !== container && container.contains(cur) && guard < 5) {
    guard++
    const t = cur.tagName.toLowerCase()
    if (/^(tbody|thead|tfoot)$/.test(t)) {
      cur = cur.parentElement
      continue
    }
    const c = vsSemanticClasses(cur)
    let seg = c.length ? `${t}.${c[0]}` : t
    if (!c.length && cur.parentElement) {
      const sameSibs = Array.from(cur.parentElement.children).filter((ch) => ch.tagName === cur!.tagName)
      if (sameSibs.length > 1) {
        const idx = sameSibs.indexOf(cur) + 1
        seg = `${t}:nth-of-type(${idx})`
      }
    }
    parts.unshift(seg)
    const joined = parts.join(' ')
    if (vsSafeQueryOne(container, joined) === target) return joined
    cur = cur.parentElement
  }
  return parts.join(' ') || tag
}

function vsParentScopePrefix(anc: Element) {
  const p = vsClosestSignificantParent(anc)
  if (!p || /^(body|html)$/i.test(p.tagName)) return { prefix: '', idPrefix: '' }
  const direct = p === anc.parentElement
  const comb = direct ? ' > ' : ' '

  let idPrefix = ''
  let cur: Element | null = p
  for (let hop = 0; hop < 3 && cur && !/^(body|html)$/i.test(cur.tagName); hop++) {
    const aid = cur.getAttribute('id') || ''
    if (aid && VS_VALID_IDENT_RE.test(aid) && !VS_HASH_CLASS_RE.test(aid)) {
      idPrefix = `#${aid}${hop === 0 && direct ? ' > ' : ' '}`
      break
    }
    cur = vsClosestSignificantParent(cur)
  }

  const pCls = vsSemanticClasses(p)
  let prefix = ''
  if (pCls.length) {
    prefix = `${p.tagName.toLowerCase()}.${pCls[0]}${comb}`
  } else if (/^(ul|ol|main|section|table)$/i.test(p.tagName)) {
    prefix = `${p.tagName.toLowerCase()}${comb}`
  }
  return { prefix, idPrefix }
}

function vsHasNestedOverlap(nodes: Element[]): boolean {
  if (nodes.length < 2) return false
  const sample = nodes.slice(0, 6)
  for (let i = 0; i < sample.length; i++) {
    for (let j = 0; j < sample.length; j++) {
      if (i !== j && sample[i].contains(sample[j])) return true
    }
  }
  return false
}

export function vsBuildContainerCandidates(doc: Document, clickedEl: Element): ContainerCandidate[] {
  const candidates: ContainerCandidate[] = []
  const seenSel = new Set<string>()
  let cur: Element | null = clickedEl
  let depth = 0

  while (cur && cur.tagName && !/^(body|html)$/i.test(cur.tagName) && depth < 9) {
    depth++
    const tag = cur.tagName.toLowerCase()
    if (/^(tbody|thead|tfoot)$/.test(tag)) {
      cur = cur.parentElement
      continue
    }
    const linkCount = cur.querySelectorAll('a[href]').length
    if (linkCount > 22) {
      cur = cur.parentElement
      continue
    }

    const semCls = vsSemanticClasses(cur)
    const { prefix, idPrefix } = vsParentScopePrefix(cur)
    const rawSels: string[] = []
    if (semCls.length) {
      if (idPrefix) rawSels.push(`${idPrefix}${tag}.${semCls[0]}`)
      if (prefix) rawSels.push(`${prefix}${tag}.${semCls[0]}`)
      rawSels.push(`${tag}.${semCls[0]}`)
      if (semCls.length > 1) rawSels.push(`${tag}.${semCls[0]}.${semCls[1]}`)
    }
    if (idPrefix) rawSels.push(`${idPrefix}${tag}`)
    if (prefix) rawSels.push(`${prefix}${tag}`)
    if (tag === 'article') rawSels.push('article')

    let bestForLevel: ContainerCandidate | null = null
    for (const sel of rawSels) {
      if (!sel || seenSel.has(sel)) continue
      const matches = vsSafeQueryAll(doc, sel)
      if (matches.length < 2 || matches.length > 150) continue
      if (!matches.includes(cur)) continue
      if (vsHasNestedOverlap(matches)) continue

      const relTitle = vsBuildRelativeSelector(cur, clickedEl)
      let hits = 0
      const distinctText = new Set<string>()
      const checkSample = matches.slice(0, 25)
      for (const m of checkSample) {
        const found = vsSafeQueryOne(m, relTitle)
        const txt = found ? (found.textContent || '').replace(/\s+/g, ' ').trim() : ''
        if (txt.length >= 2) {
          hits++
          distinctText.add(txt.toLowerCase())
        }
      }
      const hitRatio = hits / Math.max(1, checkSample.length)
      if (hits < 2 || hitRatio < 0.45 || distinctText.size < 2) continue

      let score = Math.min(matches.length, 35) * 1.6 + hitRatio * 14
      if (tag === 'article') score += 15
      else if (tag === 'li') score += 9
      else if (tag === 'tr') score += semCls.length ? 11 : -4
      else if (tag === 'section') score += 5

      if (semCls.some((c) => VS_ITEM_HINT_RE.test(c))) score += 14
      if (cur.tagName === 'A' || cur.querySelector('a[href]')) score += 6
      if (cur.querySelector('p')) score += 5
      if (cur.querySelector('img, picture')) score += 5
      if (cur.querySelector('time')) score += 4
      if (cur.children.length >= 2) score += 4

      const parentEl = cur.parentElement
      if (parentEl) {
        const sibMatches = matches.filter((m) => m.parentElement === parentEl).length
        const sibRatio = sibMatches / Math.max(1, matches.length)
        if (sibMatches >= 2) {
          score += 18 * sibRatio
          if (sibRatio < 0.75) score -= 12 * (1 - sibRatio)
        }
      }
      score -= sel.length * 0.04

      if (!bestForLevel || score > bestForLevel.score) {
        bestForLevel = { selector: sel, element: cur, count: matches.length, relTitle, score, depth }
      }
    }

    if (bestForLevel) {
      seenSel.add(bestForLevel.selector)
      candidates.push(bestForLevel)
    }
    cur = cur.parentElement
  }

  return candidates
}

export function vsNormalizePickedElement(el: Element | null, field: VisualFieldKey): Element | null {
  if (!el || !el.tagName) return null
  if (/^(html|body)$/i.test(el.tagName)) return null
  if (el.id === 'rssbar-vs-overlay-root' || el.closest('#rssbar-vs-overlay-root')) return null

  if (field === 'image') {
    if (el.tagName === 'IMG') return el
    const innerImg = el.querySelector('img')
    if (innerImg) return innerImg
    const pic = el.closest('picture, figure')
    if (pic?.querySelector('img')) return pic.querySelector('img')
    return el
  }
  if (field === 'link') {
    if (el.tagName === 'A' && el.getAttribute('href')) return el
    const upA = el.closest('a[href]')
    if (upA) return upA
    const downA = el.querySelector('a[href]')
    if (downA) return downA
    return el
  }
  if (field === 'published_at') {
    return el.closest('time') || el
  }
  if (field === 'title') {
    const elLen = (el.textContent || '').trim().length
    if (/^(span|b|i|strong|em|mark|font|small)$/i.test(el.tagName)) {
      const up = el.closest('a[href], h1, h2, h3, h4')
      if (up) {
        const upLen = (up.textContent || '').trim().length
        if (upLen <= elLen * 1.45 + 16) return up
      }
    }
  }
  return el
}

export function vsResolveLinkForCard(card: Element, titleEl: Element | null): VisualFieldRule | null {
  if (titleEl) {
    if (titleEl.tagName === 'A' && titleEl.getAttribute('href')) {
      return { path: vsBuildRelativeSelector(card, titleEl), attr: 'href' }
    }
    const innerA = titleEl.querySelector('a[href]')
    if (innerA) return { path: vsBuildRelativeSelector(card, innerA), attr: 'href' }
    const upA = titleEl.closest('a[href]')
    if (upA && (upA === card || card.contains(upA))) {
      return { path: vsBuildRelativeSelector(card, upA), attr: 'href' }
    }
  }
  if (card.tagName === 'A' && card.getAttribute('href')) {
    return { path: '.', attr: 'href' }
  }
  const anyA = card.querySelector('a[href]')
  if (anyA) return { path: vsBuildRelativeSelector(card, anyA), attr: 'href' }
  return null
}

export function vsExtractImageFromEl(el: Element | null): string {
  if (!el) return ''
  const targets: Element[] = [el]
  if (el.tagName !== 'IMG') {
    const inner = el.querySelector('img')
    if (inner) targets.push(inner)
  }
  const attrs = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'src', 'poster']
  for (const t of targets) {
    for (const a of attrs) {
      const v = (t.getAttribute(a) || '').trim()
      if (v && !v.startsWith('data:image/svg') && !v.startsWith('data:image/gif;base64,R0lGOD')) {
        return v
      }
    }
    const style = t.getAttribute('style') || ''
    const m = style.match(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/i)
    if (m?.[1]) return m[1]
  }
  return ''
}

export function vsExtractClientPreviewItems(
  doc: Document,
  itemSelector: string,
  fields: Partial<Record<VisualFieldKey, VisualFieldRule>>,
  finalUrl: string,
): PreviewItem[] {
  if (!doc || !itemSelector) return []
  const cards = vsSafeQueryAll(doc, itemSelector)
  const out: PreviewItem[] = []
  const seen = new Set<string>()
  for (const card of cards.slice(0, 35)) {
    const tRule = fields.title
    const tEl = tRule ? vsSafeQueryOne(card, tRule.path) : card.querySelector('h1, h2, h3, h4, a')
    const title = tEl ? (tEl.textContent || '').replace(/\s+/g, ' ').trim() : ''
    if (!title) continue

    let href = ''
    const lRule = fields.link || fields.title
    const lEl = lRule ? vsSafeQueryOne(card, lRule.path) : null
    if (lEl) {
      if (lEl.getAttribute('href')) href = lEl.getAttribute('href') || ''
      else if (lEl.querySelector('a[href]')) href = lEl.querySelector('a[href]')?.getAttribute('href') || ''
      else {
        const upA = lEl.closest('a[href]')
        if (upA && (upA === card || card.contains(upA))) href = upA.getAttribute('href') || ''
      }
    }
    if (!href) {
      const fallbackA = card.tagName === 'A' ? card : card.querySelector('a[href]')
      if (fallbackA) href = fallbackA.getAttribute('href') || ''
    }
    if (href && !/^https?:\/\//i.test(href) && finalUrl) {
      try {
        href = new URL(href, finalUrl).toString()
      } catch {}
    }

    const key = `${href.toLowerCase()}|${title.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)

    const sEl = fields.summary ? vsSafeQueryOne(card, fields.summary.path) : null
    const summary = sEl ? (sEl.textContent || '').replace(/\s+/g, ' ').trim() : ''

    const aEl = fields.author ? vsSafeQueryOne(card, fields.author.path) : null
    const author = aEl ? (aEl.textContent || '').replace(/\s+/g, ' ').trim() : ''

    const dEl = fields.published_at ? vsSafeQueryOne(card, fields.published_at.path) : null
    let pub = ''
    if (dEl) {
      pub =
        (fields.published_at?.attr ? dEl.getAttribute(fields.published_at.attr) : '') ||
        dEl.getAttribute('datetime') ||
        (dEl.textContent || '').replace(/\s+/g, ' ').trim()
    }

    const iEl = fields.image ? vsSafeQueryOne(card, fields.image.path) : null
    let image = iEl ? vsExtractImageFromEl(iEl) : ''
    if (image && !/^https?:\/\//i.test(image) && finalUrl) {
      try {
        image = new URL(image, finalUrl).toString()
      } catch {}
    }

    out.push({
      title,
      canonical_url: href,
      summary,
      content_text: summary,
      author,
      image_url: image,
      published_at: pub,
    })
  }
  return out
}

export function vsTryAutoExpandForSecondary(
  doc: Document,
  itemSelector: string,
  fields: Partial<Record<VisualFieldKey, VisualFieldRule>>,
  clickedEl: Element,
) {
  const cards = vsSafeQueryAll(doc, itemSelector)
  if (!cards.length) return null
  let anc = clickedEl.parentElement
  let guard = 0
  while (anc && !/^(body|html)$/i.test(anc.tagName) && guard < 6) {
    guard++
    const containedCards = cards.filter((c) => anc!.contains(c))
    if (containedCards.length === 1) {
      const origCard = containedCards[0]
      const origTitleEl = fields.title ? vsSafeQueryOne(origCard, fields.title.path) : origCard
      const cands = vsBuildContainerCandidates(doc, origTitleEl || origCard)
      const matchCand = cands.find((c) => c.element === anc)
      if (matchCand) return { newCand: matchCand, origCard, allCands: cands }
    } else if (containedCards.length > 1) {
      break
    }
    anc = anc.parentElement
  }
  return null
}

export function vsRebaseFieldsToCard(
  fields: Partial<Record<VisualFieldKey, VisualFieldRule>>,
  oldCard: Element,
  newCard: Element,
): Partial<Record<VisualFieldKey, VisualFieldRule>> {
  const nextFields: Partial<Record<VisualFieldKey, VisualFieldRule>> = {}
  for (const [k, rule] of Object.entries(fields) as [VisualFieldKey, VisualFieldRule | undefined][]) {
    if (!rule?.path) continue
    const oldEl = vsSafeQueryOne(oldCard, rule.path)
    if (oldEl && (oldEl === newCard || newCard.contains(oldEl))) {
      nextFields[k] = { ...rule, path: vsBuildRelativeSelector(newCard, oldEl) }
    }
  }
  return nextFields
}

export function vsEnsureOverlayRoot(doc: Document | null): HTMLElement | null {
  if (!doc || !doc.body) return null
  let root = doc.getElementById('rssbar-vs-overlay-root')
  if (!root) {
    root = doc.createElement('div')
    root.id = 'rssbar-vs-overlay-root'
    doc.body.appendChild(root)
  }
  return root
}

export function vsDrawHoverBox(iframe: HTMLIFrameElement | null, el: Element | null, activeField: VisualFieldKey) {
  if (!iframe?.contentDocument || !iframe.contentWindow) return
  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  const root = vsEnsureOverlayRoot(doc)
  if (!root) return

  root.querySelectorAll('.rssbar-ov-hover, .rssbar-ov-tooltip').forEach((n) => n.remove())
  if (!el || !el.getBoundingClientRect) return

  const norm = vsNormalizePickedElement(el, activeField)
  if (!norm) return
  const rect = norm.getBoundingClientRect()
  if (rect.width < 2 || rect.height < 2) return

  const meta = VS_FIELD_META[activeField]
  const box = doc.createElement('div')
  box.className = 'rssbar-ov-box rssbar-ov-hover'
  box.style.left = `${rect.left + win.scrollX - 2}px`
  box.style.top = `${rect.top + win.scrollY - 2}px`
  box.style.width = `${rect.width + 4}px`
  box.style.height = `${rect.height + 4}px`
  box.style.borderColor = meta.color
  box.style.backgroundColor = meta.bg
  root.appendChild(box)

  const previewTxt =
    activeField === 'image'
      ? vsExtractImageFromEl(norm)
        ? '图片元素'
        : norm.tagName.toLowerCase()
      : (norm.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 38)

  const tip = doc.createElement('div')
  tip.className = 'rssbar-ov-tooltip'
  tip.textContent = `设为【${meta.label}】${previewTxt ? ` · ${previewTxt}` : ''}`
  const tipTop = Math.max(4, rect.top + win.scrollY - 30)
  const tipLeft = Math.max(4, Math.min(rect.left + win.scrollX, Math.max(4, doc.documentElement.scrollWidth - 330)))
  tip.style.left = `${tipLeft}px`
  tip.style.top = `${tipTop}px`
  root.appendChild(tip)
}

export function vsPaintOverlays(
  iframe: HTMLIFrameElement | null,
  itemSelector: string,
  fields: Partial<Record<VisualFieldKey, VisualFieldRule>>,
  linkManual: boolean,
) {
  if (!iframe?.contentDocument || !iframe.contentWindow) return
  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  const root = vsEnsureOverlayRoot(doc)
  if (!root) return

  if (!itemSelector) {
    root.querySelectorAll('.rssbar-ov-item, .rssbar-ov-field').forEach((n) => n.remove())
    return
  }

  const scrollX = win.scrollX
  const scrollY = win.scrollY
  const cards = vsSafeQueryAll(doc, itemSelector)
  const maxBoxes = Math.min(cards.length, 60)
  const activeFieldNames = VS_FIELD_ORDER.filter((fname) => {
    const rule = fields[fname]
    if (!rule?.path) return false
    if (fname === 'link' && fields.title && rule.path === fields.title.path && !linkManual) return false
    return true
  })

  const measurements: {
    idx: number
    left: number
    top: number
    width: number
    height: number
    fields: { fname: VisualFieldKey; left: number; top: number; width: number; height: number }[]
  }[] = []

  for (let i = 0; i < maxBoxes; i++) {
    const card = cards[i]
    const rect = card.getBoundingClientRect()
    if (rect.width < 4 || rect.height < 4) continue
    const fieldRects: { fname: VisualFieldKey; left: number; top: number; width: number; height: number }[] = []
    for (const fname of activeFieldNames) {
      const fEl = vsSafeQueryOne(card, fields[fname]?.path)
      if (!fEl?.getBoundingClientRect) continue
      const fr = fEl.getBoundingClientRect()
      if (fr.width < 2 || fr.height < 2) continue
      fieldRects.push({
        fname,
        left: fr.left + scrollX - 1,
        top: fr.top + scrollY - 1,
        width: fr.width + 2,
        height: fr.height + 2,
      })
    }
    measurements.push({
      idx: i,
      left: rect.left + scrollX - 2,
      top: rect.top + scrollY - 2,
      width: rect.width + 4,
      height: rect.height + 4,
      fields: fieldRects,
    })
  }

  root.querySelectorAll('.rssbar-ov-item, .rssbar-ov-field').forEach((n) => n.remove())
  const frag = doc.createDocumentFragment()
  for (const m of measurements) {
    const box = doc.createElement('div')
    box.className = 'rssbar-ov-box rssbar-ov-item'
    box.style.left = `${m.left}px`
    box.style.top = `${m.top}px`
    box.style.width = `${m.width}px`
    box.style.height = `${m.height}px`

    const badge = doc.createElement('span')
    badge.className = 'rssbar-ov-item-badge'
    badge.textContent = `#${m.idx + 1}`
    box.appendChild(badge)
    frag.appendChild(box)

    for (const fr of m.fields) {
      const meta = VS_FIELD_META[fr.fname]
      const fbox = doc.createElement('div')
      fbox.className = 'rssbar-ov-box rssbar-ov-field'
      fbox.style.left = `${fr.left}px`
      fbox.style.top = `${fr.top}px`
      fbox.style.width = `${fr.width}px`
      fbox.style.height = `${fr.height}px`
      fbox.style.borderColor = meta.color
      fbox.style.backgroundColor = meta.bg

      if (m.idx < 3) {
        const ftag = doc.createElement('span')
        ftag.className = 'rssbar-ov-field-tag'
        ftag.style.backgroundColor = meta.color
        ftag.textContent = meta.label
        fbox.appendChild(ftag)
      }
      frag.appendChild(fbox)
    }
  }
  root.appendChild(frag)
}
