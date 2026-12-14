import { useCallback, useEffect, useRef, useState } from 'react'
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassTabs,
} from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowReloadHorizontalIcon,
  Cancel01Icon,
  Copy01Icon,
  MinusSignIcon,
  PlusSignIcon,
  SparklesIcon,
} from '@/components/Icons'
import { GLASS, Pill, PreviewCard } from '@/components/ui'
import { api, copyText } from '@/lib/api'
import type {
  PreviewItem,
  VisualFieldKey,
  VisualFieldRule,
  VisualPreviewResponse,
  VisualSnapshotResponse,
} from '@/lib/types'
import {
  VS_FIELD_META,
  VS_FIELD_ORDER,
  vsBuildContainerCandidates,
  vsBuildRelativeSelector,
  vsDrawHoverBox,
  vsEnsureOverlayRoot,
  vsExtractClientPreviewItems,
  vsNormalizePickedElement,
  vsPaintOverlays,
  vsRebaseFieldsToCard,
  vsResolveLinkForCard,
  vsSafeQueryAll,
  vsSafeQueryOne,
  vsTryAutoExpandForSecondary,
  type ContainerCandidate,
} from '@/lib/visualEngine'

interface VisualStudioProps {
  open: boolean
  initialUrl: string
  onClose: () => void
  onCreated: () => void
}

export function VisualStudio({ open, initialUrl, onClose, onCreated }: VisualStudioProps) {
  const [urlInput, setUrlInput] = useState(initialUrl)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [frameUrl, setFrameUrl] = useState('')
  const [finalUrl, setFinalUrl] = useState('')
  const [pageDesc, setPageDesc] = useState('')
  const [levelBadge, setLevelBadge] = useState('L1')
  const [warnings, setWarnings] = useState<string[]>([])

  const [activeField, setActiveField] = useState<VisualFieldKey>('title')
  const [itemSelector, setItemSelector] = useState('')
  const [fields, setFields] = useState<Partial<Record<VisualFieldKey, VisualFieldRule>>>({})
  const [linkManual, setLinkManual] = useState(false)

  const [matchCount, setMatchCount] = useState(0)
  const [items, setItems] = useState<PreviewItem[]>([])
  const [recipeYAML, setRecipeYAML] = useState('')
  const [rssXML, setRssXML] = useState('')
  const [syncState, setSyncState] = useState<{ label: string; tone: 'neutral' | 'accent' | 'ok' | 'warn' | 'err' }>({
    label: '等待点选',
    tone: 'neutral',
  })

  const [previewTab, setPreviewTab] = useState<'cards' | 'xml' | 'selectors'>('cards')
  const [mobilePane, setMobilePane] = useState<'canvas' | 'preview'>('canvas')
  const [feedName, setFeedName] = useState('')
  const [fullText, setFullText] = useState(false)
  const [proxyMedia, setProxyMedia] = useState(true)
  const [saving, setSaving] = useState(false)
  const [createdRssUrl, setCreatedRssUrl] = useState('')

  // Manual selector editor inputs
  const [manItem, setManItem] = useState('')
  const [manFields, setManFields] = useState<Record<VisualFieldKey, string>>({
    title: '',
    summary: '',
    image: '',
    published_at: '',
    author: '',
    link: '',
  })

  const [chainInfo, setChainInfo] = useState({ idx: -1, len: 0 })

  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const activeFieldRef = useRef<VisualFieldKey>('title')
  const itemSelectorRef = useRef('')
  const fieldsRef = useRef<Partial<Record<VisualFieldKey, VisualFieldRule>>>({})
  const linkManualRef = useRef(false)
  const containerChainRef = useRef<ContainerCandidate[]>([])
  const containerIdxRef = useRef(-1)
  const anchorElRef = useRef<Element | null>(null)
  const suggestedRef = useRef<VisualSnapshotResponse | null>(null)
  const sessionIdRef = useRef('')
  const finalUrlRef = useRef('')
  const urlRef = useRef('')
  const descRef = useRef('')
  const feedNameRef = useRef('')
  const fullTextRef = useRef(false)
  const proxyMediaRef = useRef(true)
  const openRef = useRef(open)

  const previewTimerRef = useRef<number>(0)
  const previewSeqRef = useRef(0)
  const previewAbortRef = useRef<AbortController | null>(null)
  const snapshotSeqRef = useRef(0)
  const snapshotAbortRef = useRef<AbortController | null>(null)
  const lateTimersRef = useRef<number[]>([])
  const repaintTimerRef = useRef<number>(0)
  const hoverRafRef = useRef<number>(0)
  const hoverTargetRef = useRef<Element | null>(null)

  useEffect(() => {
    activeFieldRef.current = activeField
  }, [activeField])
  useEffect(() => {
    feedNameRef.current = feedName
  }, [feedName])
  useEffect(() => {
    fullTextRef.current = fullText
  }, [fullText])
  useEffect(() => {
    proxyMediaRef.current = proxyMedia
  }, [proxyMedia])
  useEffect(() => {
    openRef.current = open
  }, [open])

  const syncManualInputs = useCallback(
    (sel: string, f: Partial<Record<VisualFieldKey, VisualFieldRule>>) => {
      setManItem(sel)
      setManFields({
        title: f.title?.path || '',
        summary: f.summary?.path || '',
        image: f.image?.path || '',
        published_at: f.published_at?.path || '',
        author: f.author?.path || '',
        link: f.link?.path || '',
      })
    },
    [],
  )

  const repaintOverlays = useCallback(() => {
    const iframe = iframeRef.current
    vsPaintOverlays(iframe, itemSelectorRef.current, fieldsRef.current, linkManualRef.current)
    const doc = iframe?.contentDocument
    if (doc && itemSelectorRef.current) {
      setMatchCount(vsSafeQueryAll(doc, itemSelectorRef.current).length)
    } else {
      setMatchCount(0)
    }
  }, [])

  const scheduleRepaint = useCallback(() => {
    window.clearTimeout(repaintTimerRef.current)
    repaintTimerRef.current = window.setTimeout(repaintOverlays, 50)
  }, [repaintOverlays])

  const syncServerPreview = useCallback(
    async (immediate = false) => {
      window.clearTimeout(previewTimerRef.current)
      const sel = itemSelectorRef.current
      if (!sel) {
        setItems([])
        setRecipeYAML('')
        setRssXML('')
        setSyncState({ label: '等待点选', tone: 'neutral' })
        return
      }

      const doc = iframeRef.current?.contentDocument
      if (doc) {
        const local = vsExtractClientPreviewItems(doc, sel, fieldsRef.current, finalUrlRef.current)
        if (local.length) setItems(local)
      }

      const run = async () => {
        previewAbortRef.current?.abort()
        const ctrl = new AbortController()
        previewAbortRef.current = ctrl
        const seq = ++previewSeqRef.current
        setSyncState({ label: '校验中…', tone: 'accent' })
        try {
          const res = await api<VisualPreviewResponse>('/api/v1/visual/preview', {
            method: 'POST',
            signal: ctrl.signal,
            body: JSON.stringify({
              session_id: sessionIdRef.current,
              url: urlRef.current,
              name: feedNameRef.current.trim() || suggestedRef.current?.title || '',
              description: descRef.current,
              item_selector: sel,
              fields: fieldsRef.current,
              full_text: fullTextRef.current,
              proxy_media: proxyMediaRef.current,
              max_items: 30,
            }),
          })
          if (!openRef.current || seq !== previewSeqRef.current) return
          if (!res.ok) {
            setItems([])
            setRecipeYAML('')
            setRssXML('')
            setSyncState({ label: '校验异常', tone: 'err' })
            toast.error(res.error || '规则校验失败')
            return
          }
          const nextItems = res.items || []
          setItems(nextItems)
          setRecipeYAML(res.recipe_yaml || '')
          setRssXML(res.rss_xml || '')
          setWarnings(res.warnings || [])
          setSyncState({
            label: `${nextItems.length} 条已校验`,
            tone: nextItems.length ? 'ok' : 'warn',
          })
        } catch (err) {
          if ((err as Error)?.name === 'AbortError' || !openRef.current || seq !== previewSeqRef.current) return
          setSyncState({ label: '校验失败', tone: 'err' })
        }
      }

      if (immediate) await run()
      else previewTimerRef.current = window.setTimeout(run, 200)
    },
    [],
  )

  const applySelectionState = useCallback(
    (
      nextSelector: string,
      nextFields: Partial<Record<VisualFieldKey, VisualFieldRule>>,
      nextLinkManual: boolean,
    ) => {
      itemSelectorRef.current = nextSelector
      fieldsRef.current = nextFields
      linkManualRef.current = nextLinkManual
      setItemSelector(nextSelector)
      setFields({ ...nextFields })
      setLinkManual(nextLinkManual)
      syncManualInputs(nextSelector, nextFields)
      repaintOverlays()
    },
    [repaintOverlays, syncManualInputs],
  )

  const handleCanvasClick = useCallback(
    (rawEl: Element | null) => {
      const doc = iframeRef.current?.contentDocument
      if (!doc || !rawEl) return
      const field = activeFieldRef.current
      const el = vsNormalizePickedElement(rawEl, field)
      if (!el) return

      setCreatedRssUrl('')
      const curCards = itemSelectorRef.current ? vsSafeQueryAll(doc, itemSelectorRef.current) : []
      const containingCard = curCards.find((c) => c === el || c.contains(el)) || null

      if (field === 'title' || !itemSelectorRef.current) {
        if (!containingCard || !itemSelectorRef.current) {
          const cands = vsBuildContainerCandidates(doc, el)
          if (!cands.length) {
            toast.warning('未识别到重复条目，请点击列表中的文章标题')
            return
          }
          let bestIdx = 0
          for (let i = 1; i < cands.length; i++) {
            if (cands[i].score > cands[bestIdx].score) bestIdx = i
          }
          const best = cands[bestIdx]
          containerChainRef.current = cands
          containerIdxRef.current = bestIdx
          setChainInfo({ idx: bestIdx, len: cands.length })
          anchorElRef.current = el
          const nextFields: Partial<Record<VisualFieldKey, VisualFieldRule>> = {
            title: { path: best.relTitle },
          }
          const autoLink = vsResolveLinkForCard(best.element, el)
          if (autoLink) nextFields.link = autoLink
          applySelectionState(best.selector, nextFields, false)
          toast.success(`已框选 ${best.count} 条内容`)
        } else {
          anchorElRef.current = el
          const nextFields = { ...fieldsRef.current, title: { path: vsBuildRelativeSelector(containingCard, el) } }
          if (!linkManualRef.current) {
            const autoLink = vsResolveLinkForCard(containingCard, el)
            if (autoLink) nextFields.link = autoLink
          }
          applySelectionState(itemSelectorRef.current, nextFields, linkManualRef.current)
          toast.success('已更新标题规则')
        }
        void syncServerPreview(false)
        return
      }

      let targetCard = containingCard
      let nextSelector = itemSelectorRef.current
      let nextFields = { ...fieldsRef.current }

      if (!targetCard) {
        const expanded = vsTryAutoExpandForSecondary(doc, itemSelectorRef.current, fieldsRef.current, el)
        if (expanded) {
          nextFields = vsRebaseFieldsToCard(fieldsRef.current, expanded.origCard, expanded.newCand.element)
          nextSelector = expanded.newCand.selector
          containerChainRef.current = expanded.allCands
          containerIdxRef.current = expanded.allCands.indexOf(expanded.newCand)
          setChainInfo({ idx: containerIdxRef.current, len: expanded.allCands.length })
          targetCard = expanded.newCand.element
          toast.info(`已自动扩大条目范围（${expanded.newCand.count} 条）`)
        } else {
          toast.warning('请点击条目框内元素，或先点击「+ 扩大」')
          return
        }
      }

      const relPath = vsBuildRelativeSelector(targetCard, el)
      const rule: VisualFieldRule = { path: relPath }
      let nextLinkManual = linkManualRef.current
      if (field === 'link') {
        rule.attr = 'href'
        nextLinkManual = true
      } else if (field === 'published_at' && el.hasAttribute('datetime')) {
        rule.attr = 'datetime'
      }
      nextFields[field] = rule
      applySelectionState(nextSelector, nextFields, nextLinkManual)
      toast.success(`已选取【${VS_FIELD_META[field].label}】`)
      void syncServerPreview(false)
    },
    [applySelectionState, syncServerPreview],
  )

  const adjustScope = (delta: number) => {
    const nextIdx = containerIdxRef.current + delta
    if (nextIdx < 0 || nextIdx >= containerChainRef.current.length) return
    const prevCand = containerChainRef.current[containerIdxRef.current]
    const nextCand = containerChainRef.current[nextIdx]
    if (!prevCand || !nextCand) return

    const rebased = vsRebaseFieldsToCard(fieldsRef.current, prevCand.element, nextCand.element)
    if (!rebased.title && anchorElRef.current && nextCand.element.contains(anchorElRef.current)) {
      rebased.title = { path: vsBuildRelativeSelector(nextCand.element, anchorElRef.current) }
    }
    if (!rebased.link) {
      const autoLink = vsResolveLinkForCard(nextCand.element, anchorElRef.current)
      if (autoLink) rebased.link = autoLink
    }
    containerIdxRef.current = nextIdx
    setChainInfo({ idx: nextIdx, len: containerChainRef.current.length })
    applySelectionState(nextCand.selector, rebased, linkManualRef.current)
    toast.info(`条目范围已${delta > 0 ? '扩大' : '缩小'}（${nextCand.count} 条）`)
    void syncServerPreview(false)
  }

  const applySuggested = useCallback(() => {
    const sug = suggestedRef.current
    if (!sug?.suggested_item_selector) {
      toast.warning('未能自动推测结构，请直接点选网页标题')
      return
    }
    const nextSel = sug.suggested_item_selector
    const nextFields: Partial<Record<VisualFieldKey, VisualFieldRule>> = JSON.parse(
      JSON.stringify(sug.suggested_fields || {}),
    )
    const doc = iframeRef.current?.contentDocument
    if (doc) {
      const cards = vsSafeQueryAll(doc, nextSel)
      if (cards.length) {
        const titleEl = nextFields.title ? vsSafeQueryOne(cards[0], nextFields.title.path) : cards[0]
        anchorElRef.current = titleEl || cards[0]
        const cands = vsBuildContainerCandidates(doc, anchorElRef.current)
        containerChainRef.current = cands
        const idx = cands.findIndex((c) => c.selector === nextSel || c.element === cards[0])
        containerIdxRef.current = idx
        setChainInfo({ idx, len: cands.length })
      }
    }
    setItems(sug.suggested_items || [])
    setRecipeYAML(sug.suggested_recipe_yaml || '')
    setRssXML(sug.suggested_rss_xml || '')
    setSyncState({
      label: `智能识别 · ${(sug.suggested_items || []).length} 条`,
      tone: (sug.suggested_items || []).length ? 'ok' : 'warn',
    })
    applySelectionState(nextSel, nextFields, false)
  }, [applySelectionState])

  const resetSelection = useCallback(() => {
    window.clearTimeout(previewTimerRef.current)
    previewSeqRef.current++
    previewAbortRef.current?.abort()
    containerChainRef.current = []
    containerIdxRef.current = -1
    setChainInfo({ idx: -1, len: 0 })
    anchorElRef.current = null
    setCreatedRssUrl('')
    setActiveField('title')
    setItems([])
    setRecipeYAML('')
    setRssXML('')
    setSyncState({ label: '等待点选', tone: 'neutral' })
    applySelectionState('', {}, false)
  }, [applySelectionState])

  const loadSnapshot = useCallback(
    async (rawUrl: string) => {
      const target = rawUrl.trim()
      if (!target) {
        toast.warning('请输入网页链接')
        return
      }
      snapshotAbortRef.current?.abort()
      const ctrl = new AbortController()
      snapshotAbortRef.current = ctrl
      const seq = ++snapshotSeqRef.current

      resetSelection()
      setLoading(true)
      setLoadError('')
      setWarnings([])
      setFrameUrl('')

      try {
        const res = await api<VisualSnapshotResponse>('/api/v1/visual/snapshot', {
          method: 'POST',
          signal: ctrl.signal,
          body: JSON.stringify({ url: target, auto_suggest: true }),
        })
        if (!openRef.current || seq !== snapshotSeqRef.current) return
        if (!res.ok) {
          setLoadError(res.error || '加载网页快照失败')
          setLoading(false)
          return
        }
        suggestedRef.current = res
        sessionIdRef.current = res.session_id || ''
        urlRef.current = res.url || target
        finalUrlRef.current = res.final_url || target
        descRef.current = res.description || ''

        setSessionId(res.session_id || '')
        setFinalUrl(res.final_url || target)
        setPageDesc(res.description || '')
        setFeedName(res.title || '')
        setLevelBadge(`${res.level_used || 'L1'}${res.latency_ms ? ` · ${res.latency_ms}ms` : ''}`)
        setWarnings(res.warnings || [])
        setFrameUrl(res.frame_url || '')
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || !openRef.current || seq !== snapshotSeqRef.current) return
        setLoadError((err as Error).message || '加载失败')
        setLoading(false)
      }
    },
    [resetSelection],
  )

  const bindIframeDoc = useCallback(() => {
    const iframe = iframeRef.current
    if (!iframe?.contentDocument || !iframe.contentWindow) return
    const doc = iframe.contentDocument
    const win = iframe.contentWindow
    if ((doc as Document & { _rssbarBound?: boolean })._rssbarBound) return
    ;(doc as Document & { _rssbarBound?: boolean })._rssbarBound = true

    vsEnsureOverlayRoot(doc)

    doc.addEventListener(
      'mousemove',
      (e) => {
        const target = e.target as Element | null
        if (target === hoverTargetRef.current) return
        hoverTargetRef.current = target
        cancelAnimationFrame(hoverRafRef.current)
        hoverRafRef.current = requestAnimationFrame(() =>
          vsDrawHoverBox(iframeRef.current, target, activeFieldRef.current),
        )
      },
      true,
    )
    doc.addEventListener(
      'mouseleave',
      () => {
        hoverTargetRef.current = null
        vsDrawHoverBox(iframeRef.current, null, activeFieldRef.current)
      },
      true,
    )
    doc.addEventListener(
      'click',
      (e) => {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        handleCanvasClick(e.target as Element | null)
      },
      true,
    )
    doc.addEventListener(
      'submit',
      (e) => {
        e.preventDefault()
        e.stopPropagation()
      },
      true,
    )
    win.addEventListener('resize', scheduleRepaint, { passive: true })
    doc.addEventListener('load', scheduleRepaint, true)

    lateTimersRef.current.forEach((t) => window.clearTimeout(t))
    lateTimersRef.current = [
      window.setTimeout(repaintOverlays, 180),
      window.setTimeout(repaintOverlays, 700),
      window.setTimeout(repaintOverlays, 1600),
    ]

    setLoading(false)
    if (suggestedRef.current?.suggested_item_selector && (suggestedRef.current.suggested_items?.length || 0) >= 2) {
      applySuggested()
    }
  }, [applySuggested, handleCanvasClick, repaintOverlays, scheduleRepaint])

  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    setUrlInput(initialUrl)
    setMobilePane('canvas')
    if (initialUrl.trim()) {
      void loadSnapshot(initialUrl)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      lateTimersRef.current.forEach((t) => window.clearTimeout(t))
      window.clearTimeout(previewTimerRef.current)
      window.clearTimeout(repaintTimerRef.current)
      cancelAnimationFrame(hoverRafRef.current)
      previewAbortRef.current?.abort()
      snapshotAbortRef.current?.abort()
    }
  }, [open, initialUrl, loadSnapshot, onClose])

  if (!open) return null

  const clearField = (f: VisualFieldKey) => {
    if (f === 'title') {
      resetSelection()
      return
    }
    const next = { ...fieldsRef.current }
    delete next[f]
    applySelectionState(itemSelectorRef.current, next, f === 'link' ? false : linkManualRef.current)
    void syncServerPreview(false)
  }

  const applyManualSelectors = () => {
    const nextSel = manItem.trim()
    if (!nextSel) {
      toast.warning('请填写条目容器选择器')
      return
    }
    const nextFields: Partial<Record<VisualFieldKey, VisualFieldRule>> = {}
    for (const key of VS_FIELD_ORDER) {
      const p = manFields[key].trim()
      if (!p) continue
      nextFields[key] = key === 'link' ? { path: p, attr: 'href' } : { path: p }
    }
    applySelectionState(nextSel, nextFields, Boolean(nextFields.link))
    void syncServerPreview(true)
    toast.success('已应用手动规则')
  }

  const handleConfirm = async () => {
    if (!itemSelectorRef.current) return
    setSaving(true)
    try {
      await syncServerPreview(true)
      const latestYaml = recipeYAML
      const res = await api<{ feed_urls?: { rss?: string } }>('/api/v1/sources', {
        method: 'POST',
        body: JSON.stringify({
          name: feedName.trim() || suggestedRef.current?.title || finalUrl,
          description: pageDesc,
          url: urlRef.current || finalUrl,
          site_url: finalUrl,
          current_level: suggestedRef.current?.level_used || 'L1',
          recipe_yaml: latestYaml,
          full_text: fullText,
          proxy_media: proxyMedia,
          initial_items: items,
        }),
      })
      const rss = res.feed_urls?.rss || ''
      setCreatedRssUrl(rss)
      if (rss) await copyText(rss, '已生成并复制 RSS 链接')
      else toast.success('已生成订阅')
      onCreated()
    } catch (err) {
      toast.error((err as Error).message || '生成订阅失败')
    } finally {
      setSaving(false)
    }
  }

  const activeMeta = VS_FIELD_META[activeField]

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground">
      {/* Top Bar — 40px uniform row */}
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-tight">可视化框选</span>
          <Pill tone="neutral">{levelBadge}</Pill>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void loadSnapshot(urlInput)
          }}
          className="flex min-w-0 flex-1 items-center gap-2"
        >
          <GlassInput
            size="md"
            value={urlInput}
            onValueChange={setUrlInput}
            placeholder="输入目标网页地址"
            clearLabel="清空"
            className="min-w-0 flex-1"
          />
          <GlassButton
            type="submit"
            size="md"
            material="tinted"
            className={GLASS.subtle}
            icon={<AppIcon icon={ArrowReloadHorizontalIcon} />}
          >
            加载
          </GlassButton>
        </form>

        <GlassButtonGroup aria-label="画布工具" size="md" className={GLASS.group}>
          <GlassButtonGroupItem onClick={applySuggested} aria-label="智能自动框选">
            <AppIcon icon={SparklesIcon} />
            <span className="hidden md:inline">自动</span>
          </GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem onClick={resetSelection} aria-label="清空重选">
            清空
          </GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem onClick={onClose} aria-label="关闭画布">
            <AppIcon icon={Cancel01Icon} />
          </GlassButtonGroupItem>
        </GlassButtonGroup>
      </header>

      {/* Field Selection Bar */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar border-b border-border bg-background px-3 py-2 sm:px-4">
        <div className="flex shrink-0 items-center gap-1.5">
          {VS_FIELD_ORDER.map((f) => {
            const meta = VS_FIELD_META[f]
            const isActive = f === activeField
            const hasVal = Boolean(fields[f]?.path)
            return (
              <div
                key={f}
                className={`inline-flex h-8 shrink-0 items-center rounded-full border text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-foreground bg-foreground text-background'
                    : hasVal
                      ? 'border-border-strong bg-surface text-foreground'
                      : 'border-border bg-surface/60 text-muted-foreground hover:text-foreground'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveField(f)}
                  className="inline-flex h-full items-center gap-1.5 px-3"
                >
                  <span className="size-2 rounded-full" style={{ background: meta.color }} />
                  <span>{meta.label}</span>
                  {hasVal && <span className="text-[10px] opacity-80">✓</span>}
                </button>
                {hasVal && (
                  <button
                    type="button"
                    aria-label={`清除${meta.label}`}
                    onClick={() => clearField(f)}
                    className="mr-1.5 inline-flex size-4 items-center justify-center rounded-full hover:bg-current/15"
                  >
                    ×
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <GlassButtonGroup aria-label="条目范围调整" size="sm" className={GLASS.group}>
            <GlassButtonGroupItem
              aria-label="缩小范围"
              disabled={!(chainInfo.len > 1 && chainInfo.idx > 0)}
              onClick={() => adjustScope(-1)}
            >
              <AppIcon icon={MinusSignIcon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem
              aria-label="扩大范围"
              disabled={!(chainInfo.len > 1 && chainInfo.idx < chainInfo.len - 1)}
              onClick={() => adjustScope(1)}
            >
              <AppIcon icon={PlusSignIcon} />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
          <Pill tone={matchCount > 0 ? 'ok' : 'neutral'}>
            {matchCount > 0 ? `已框选 ${matchCount} 条` : '待点选'}
          </Pill>
        </div>
      </div>

      {/* Mobile Pane Switcher (<= 768px) */}
      <div className="flex justify-center border-b border-border bg-surface px-3 py-2 md:hidden">
        <GlassTabs
          aria-label="视图切换"
          size="sm"
          value={mobilePane}
          onValueChange={(v) => {
            setMobilePane(v)
            if (v === 'canvas') scheduleRepaint()
          }}
          options={[
            { value: 'canvas', label: '网页框选' },
            { value: 'preview', label: `RSS 预览 (${items.length})` },
          ]}
        />
      </div>

      {/* Workspace Split */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Canvas */}
        <div
          className={`relative min-h-0 flex-col bg-stage ${
            mobilePane === 'canvas' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* HUD strip */}
          <div className="flex items-center gap-2 border-b border-border bg-surface/90 px-3 py-1.5 text-xs text-muted-foreground">
            <span className="size-2 shrink-0 rounded-full" style={{ background: activeMeta.color }} />
            <span className="truncate">
              正在选取【{activeMeta.label}】— {activeMeta.hud}
            </span>
          </div>

          {warnings.length > 0 && (
            <div className="border-b border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-300">
              {warnings.join(' ')}
            </div>
          )}

          <div className="relative min-h-0 flex-1">
            {frameUrl && (
              <iframe
                ref={iframeRef}
                src={frameUrl}
                sandbox="allow-same-origin"
                title="网页可视化选取画布"
                onLoad={bindIframeDoc}
                className="h-full w-full border-0 bg-white"
              />
            )}

            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/80 backdrop-blur-sm">
                <div className="text-sm font-medium">正在加载网页画布…</div>
                <div className="text-xs text-muted-foreground">已自动隔离站点脚本，可安全点选任意元素</div>
              </div>
            )}

            {loadError && !loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/95 p-6 text-center">
                <div className="text-sm font-semibold text-foreground">网页加载失败</div>
                <div className="max-w-md text-xs text-muted-foreground">{loadError}</div>
                <div className="flex items-center gap-2">
                  <GlassButton
                    size="md"
                    material="tinted"
                    className={GLASS.subtle}
                    onClick={() => void loadSnapshot(urlInput)}
                  >
                    重试
                  </GlassButton>
                  <GlassButton size="md" material="tinted" className={GLASS.primary} onClick={onClose}>
                    关闭
                  </GlassButton>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Preview & Confirm Sidebar */}
        <aside
          className={`min-h-0 flex-col border-l border-border bg-surface ${
            mobilePane === 'preview' ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <GlassTabs
              aria-label="预览模式"
              size="sm"
              value={previewTab}
              onValueChange={setPreviewTab}
              options={[
                { value: 'cards', label: '卡片' },
                { value: 'xml', label: 'XML' },
                { value: 'selectors', label: '规则' },
              ]}
            />
            <Pill tone={syncState.tone}>{syncState.label}</Pill>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto thin-scroll p-3.5">
            {previewTab === 'cards' && (
              <div className="space-y-2.5">
                {items.length ? (
                  items.slice(0, 25).map((it, idx) => <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} />)
                ) : (
                  <div className="rounded-xl border border-dashed border-border-strong p-6 text-center text-xs text-muted-foreground">
                    点击左侧网页标题或顶部「自动」即可预览条目。
                  </div>
                )}
              </div>
            )}

            {previewTab === 'xml' && (
              <div className="space-y-2">
                <div className="flex justify-end">
                  <GlassButton
                    size="sm"
                    material="tinted"
                    className={GLASS.subtle}
                    icon={<AppIcon icon={Copy01Icon} />}
                    disabled={!rssXML}
                    onClick={() => copyText(rssXML, '已复制 XML')}
                  >
                    复制 XML
                  </GlassButton>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-border bg-code p-3 font-mono text-[11px] leading-relaxed text-foreground">
                  {rssXML || '<!-- 选取条目后将生成标准 RSS 2.0 XML -->'}
                </pre>
              </div>
            )}

            {previewTab === 'selectors' && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">条目容器 (item_selector)</label>
                  <GlassInput
                    size="sm"
                    value={manItem}
                    onValueChange={setManItem}
                    placeholder="如 article.post"
                    className="w-full"
                  />
                </div>
                {VS_FIELD_ORDER.map((k) => (
                  <div key={k} className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      {VS_FIELD_META[k].label} ({k})
                    </label>
                    <GlassInput
                      size="sm"
                      value={manFields[k]}
                      onValueChange={(v) => setManFields((prev) => ({ ...prev, [k]: v }))}
                      placeholder="相对 CSS 选择器"
                      className="w-full"
                    />
                  </div>
                ))}
                <GlassButton
                  size="md"
                  material="tinted"
                  className={`w-full ${GLASS.subtle}`}
                  onClick={applyManualSelectors}
                >
                  应用规则并重新框选
                </GlassButton>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="space-y-3 border-t border-border bg-surface p-3.5">
            {createdRssUrl && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
                <span className="truncate font-mono text-emerald-800 dark:text-emerald-300">{createdRssUrl}</span>
                <button
                  type="button"
                  onClick={() => copyText(createdRssUrl, '已复制 RSS')}
                  className="shrink-0 font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                >
                  复制
                </button>
              </div>
            )}

            <GlassInput
              size="md"
              value={feedName}
              onValueChange={setFeedName}
              placeholder="订阅名称"
              clearLabel="清空"
              className="w-full"
            />

            <div className="flex items-center justify-between gap-3">
              <Switch size="sm" label="抓取全文" checked={fullText} onChange={setFullText} />
              <Switch size="sm" label="图片中转" checked={proxyMedia} onChange={setProxyMedia} />
            </div>

            <GlassButton
              size="md"
              material="tinted"
              className={`w-full ${GLASS.primary}`}
              disabled={items.length === 0 || saving || !sessionId}
              onClick={handleConfirm}
            >
              {saving
                ? '生成中…'
                : items.length > 0
                  ? `生成 RSS 订阅（${items.length} 条）`
                  : '请先点选条目'}
            </GlassButton>
          </div>
        </aside>
      </div>
    </div>
  )
}
