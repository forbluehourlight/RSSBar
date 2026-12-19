import { useCallback, useEffect, useRef, useState } from 'react'
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassTabs,
} from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AlertCircleIcon,
  AppIcon,
  ArrowReloadHorizontalIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  CodeIcon,
  Copy01Icon,
  Cursor02Icon,
  Delete02Icon,
  Link01Icon,
  MinusSignIcon,
  PlusSignIcon,
  RefreshIcon,
  RssIcon,
  SparklesIcon,
  Tick02Icon,
} from '@/components/Icons'
import {
  CopyField,
  EmptyState,
  GLASS,
  IconButton,
  Pill,
  PreviewCard,
  QuietButton,
  Skeleton,
  StatusDot,
  TextInput,
} from '@/components/ui'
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

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** Keeps the studio mounted for its exit animation after `open` turns false. */
function usePresence(open: boolean, ms = 210) {
  const [present, setPresent] = useState(open)
  useEffect(() => {
    if (open) {
      setPresent(true)
      return
    }
    const t = window.setTimeout(() => setPresent(false), ms)
    return () => window.clearTimeout(t)
  }, [open, ms])
  return present
}

export function VisualStudio({ open, initialUrl, onClose, onCreated }: VisualStudioProps) {
  const present = usePresence(open)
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

  if (!open && !present) return null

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
  const closing = !open
  const pickedCount = VS_FIELD_ORDER.filter((f) => Boolean(fields[f]?.path)).length

  const steps: { label: string; done: boolean }[] = [
    { label: '加载网页', done: Boolean(frameUrl) && !loading && !loadError },
    { label: '点选条目', done: Boolean(itemSelector) },
    { label: '校验预览', done: items.length > 0 && syncState.tone === 'ok' },
    { label: '生成订阅', done: Boolean(createdRssUrl) },
  ]
  const currentStep = steps.findIndex((s) => !s.done)

  const fieldOptions = VS_FIELD_ORDER.map((f) => {
    const meta = VS_FIELD_META[f]
    const hasVal = Boolean(fields[f]?.path)
    return {
      value: f,
      'aria-label': `选取${meta.label}`,
      label: (
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: meta.color }} />
          <span>{meta.label}</span>
          {hasVal && <AppIcon icon={Tick02Icon} className="!size-3 opacity-70" />}
        </span>
      ),
    }
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="可视化框选画布"
      className={cx(
        'fixed inset-0 z-50 flex flex-col gap-2 p-2 text-foreground sm:gap-3 sm:p-3 motion-reduce:animate-none',
        closing
          ? 'pointer-events-none [animation:rb-pop_200ms_cubic-bezier(0.4,0,1,1)_reverse_both]'
          : '[animation:rb-pop_360ms_var(--ease-out)_both]',
      )}
    >
      <div className="app-backdrop" aria-hidden />

      {/* ── Top toolbar: name · URL · steps · actions (one 40px row) ── */}
      <header className="surface-strong relative z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] px-2.5 py-2 sm:px-3 lg:flex-nowrap">
        <div className="flex min-w-0 items-center gap-2.5 pl-0.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#3b9bff] to-[#7c5cff] text-white shadow-[0_6px_16px_-8px_rgba(59,155,255,0.8)] [&_svg]:size-[18px]">
            <AppIcon icon={Cursor02Icon} />
          </span>
          <div className="min-w-0">
            <div className="text-[14px] leading-5 font-semibold tracking-[-0.01em]">可视化框选</div>
            <div className="flex items-center gap-1.5 text-[11px] leading-4 text-faint">
              <span className="font-mono tabular">{levelBadge}</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void loadSnapshot(urlInput)
          }}
          className="order-last flex w-full min-w-0 items-center gap-2 lg:order-none lg:w-auto lg:flex-1"
        >
          <TextInput
            value={urlInput}
            onValueChange={setUrlInput}
            placeholder="输入目标网页地址"
            size="lg"
            start={<AppIcon icon={Link01Icon} />}
            className="font-mono text-xs"
            wrapperClassName="min-w-0 flex-1"
          />
          <GlassButton
            type="submit"
            size="md"
            material="tinted"
            className={GLASS.primary}
            icon={<AppIcon icon={ArrowReloadHorizontalIcon} />}
            iconPosition="start"
          >
            加载
          </GlassButton>
        </form>

        {/* Step indicator */}
        <ol className="hidden shrink-0 items-center gap-1 xl:flex" aria-label="进度">
          {steps.map((s, i) => {
            const isCurrent = i === currentStep
            return (
              <li key={s.label} className="flex items-center gap-1">
                {i > 0 && <span className={cx('h-px w-3 transition-colors', s.done || isCurrent ? 'bg-foreground/30' : 'bg-border-strong')} />}
                <span
                  className={cx(
                    'inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium transition-colors duration-300',
                    s.done
                      ? 'text-foreground'
                      : isCurrent
                        ? 'bg-accent-soft text-accent'
                        : 'text-faint',
                  )}
                >
                  <span
                    className={cx(
                      'flex size-4 items-center justify-center rounded-full text-[9.5px] font-semibold tabular transition-colors duration-300',
                      s.done ? 'bg-ok text-white' : isCurrent ? 'bg-accent text-white' : 'bg-muted-strong text-muted-foreground',
                    )}
                  >
                    {s.done ? <AppIcon icon={Tick02Icon} className="size-2.5" strokeWidth={3} /> : i + 1}
                  </span>
                  {s.label}
                </span>
              </li>
            )
          })}
        </ol>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <GlassButtonGroup aria-label="框选操作" className={GLASS.group}>
            <GlassButtonGroupItem reveal="智能框选" aria-label="智能自动框选" className="2xl:[--glass-open:1]" onClick={applySuggested}>
              <AppIcon icon={SparklesIcon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem reveal="清空重选" aria-label="清空重选" className="2xl:[--glass-open:1]" onClick={resetSelection}>
              <AppIcon icon={Delete02Icon} />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
          <GlassButton
            size="md"
            material="tinted"
            className={`w-10 !px-0 ${GLASS.subtle}`}
            aria-label="关闭画布"
            icon={<AppIcon icon={Cancel01Icon} />}
            onClick={onClose}
          />
        </div>
      </header>

      {/* Mobile pane switcher */}
      <div className="relative z-10 flex justify-center md:hidden">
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

      {/* ── Workspace: canvas · inspector ── */}
      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Canvas */}
        <section
          className={cx(
            'surface min-h-0 flex-col overflow-hidden rounded-[20px]',
            mobilePane === 'canvas' ? 'flex' : 'hidden md:flex',
          )}
        >
          {/* Field picker + scope (one 40px row) */}
          <div className="hairline-b flex items-center gap-3 px-2.5 py-2 sm:px-3">
            <div className="fade-x min-w-0 flex-1 overflow-x-auto no-scrollbar">
              <GlassTabs
                aria-label="选取字段"
                value={activeField}
                onValueChange={setActiveField}
                options={fieldOptions}
              />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden text-[11px] text-faint lg:inline">范围</span>
              <GlassButtonGroup aria-label="条目范围" className={GLASS.group}>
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
            </div>
          </div>

          {/* HUD */}
          <div className="hairline-b flex min-h-10 items-center gap-2.5 px-3.5 py-1.5 text-xs text-muted-foreground sm:px-4">
            <span
              key={activeField}
              className="anim-pop size-2 shrink-0 rounded-full"
              style={{ background: activeMeta.color, boxShadow: `0 0 0 3px ${activeMeta.bg}` }}
            />
            <span key={`hud-${activeField}`} className="anim-fade min-w-0 flex-1 truncate">
              正在选取<span className="font-medium text-foreground">【{activeMeta.label}】</span>— {activeMeta.hud}
            </span>
            <Pill tone={matchCount > 0 ? 'ok' : 'neutral'} dot={matchCount > 0} className="tabular">
              {matchCount > 0 ? `已框选 ${matchCount} 条` : '待点选'}
            </Pill>
            {fields[activeField]?.path && (
              <QuietButton size="xs" variant="ghost" onClick={() => clearField(activeField)} className="hidden sm:inline-flex">
                清除{activeMeta.label}
              </QuietButton>
            )}
          </div>

          {warnings.length > 0 && (
            <div className="anim-fade flex items-start gap-2 border-b border-amber-500/20 bg-amber-500/[0.08] px-4 py-2 text-xs text-amber-800 dark:text-amber-200">
              <span className="mt-[5px]">
                <StatusDot tone="warn" />
              </span>
              <span className="min-w-0 flex-1 leading-relaxed">{warnings.join(' ')}</span>
            </div>
          )}

          <div className="relative min-h-0 flex-1 bg-stage">
            {frameUrl && (
              <iframe
                ref={iframeRef}
                src={frameUrl}
                sandbox="allow-same-origin"
                title="网页可视化选取画布"
                onLoad={bindIframeDoc}
                className="anim-fade h-full w-full border-0 bg-white"
              />
            )}

            {!frameUrl && !loading && !loadError && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <EmptyState
                  icon={<AppIcon icon={Cursor02Icon} />}
                  title="输入网页地址开始框选"
                  hint="加载后点击任意一条文章标题，自动识别同类条目；再依次点选简介、图片、时间等字段。"
                  className="w-full max-w-md"
                />
              </div>
            )}

            {loading && (
              <div className="anim-fade absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/70 backdrop-blur-md">
                <span className="surface-strong flex size-12 items-center justify-center rounded-[14px] text-muted-foreground">
                  <AppIcon icon={RefreshIcon} className="spin size-5" />
                </span>
                <div className="text-sm font-medium">正在加载网页画布…</div>
                <div className="text-xs text-muted-foreground">已自动隔离站点脚本，可安全点选任意元素</div>
                <div className="mt-2 w-56 space-y-2">
                  <Skeleton className="h-2.5 w-full" />
                  <Skeleton className="h-2.5 w-4/5" />
                </div>
              </div>
            )}

            {loadError && !loading && (
              <div className="anim-fade absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 p-6 text-center backdrop-blur-md">
                <span className="flex size-12 items-center justify-center rounded-[14px] bg-rose-500/10 text-err [&_svg]:size-5">
                  <AppIcon icon={AlertCircleIcon} />
                </span>
                <div className="text-sm font-semibold text-foreground">网页加载失败</div>
                <div className="max-w-md text-xs leading-relaxed text-muted-foreground">{loadError}</div>
                <div className="mt-1 flex items-center gap-2">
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
        </section>

        {/* Inspector */}
        <aside
          className={cx(
            'surface min-h-0 flex-col overflow-hidden rounded-[20px]',
            mobilePane === 'preview' ? 'flex' : 'hidden md:flex',
          )}
        >
          <div className="hairline-b flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
            <GlassTabs
              aria-label="预览模式"
              size="sm"
              value={previewTab}
              onValueChange={setPreviewTab}
              options={[
                { value: 'cards', label: `预览 ${items.length}` },
                { value: 'xml', label: 'XML' },
                { value: 'selectors', label: '规则' },
              ]}
            />
            <Pill tone={syncState.tone} dot className="tabular">
              {syncState.label}
            </Pill>
          </div>

          {/* Live stats */}
          <div className="hairline-b grid grid-cols-3 divide-x divide-border">
            {[
              { label: '已框选', value: matchCount, tone: matchCount > 0 ? 'text-foreground' : 'text-faint' },
              { label: '已校验', value: items.length, tone: items.length > 0 ? 'text-foreground' : 'text-faint' },
              { label: '字段', value: `${pickedCount}/${VS_FIELD_ORDER.length}`, tone: pickedCount > 0 ? 'text-foreground' : 'text-faint' },
            ].map((s) => (
              <div key={s.label} className="px-4 py-2.5">
                <div className="text-[11px] text-faint">{s.label}</div>
                <div className={cx('mt-0.5 text-[18px] leading-6 font-semibold tracking-[-0.02em] tabular', s.tone)}>{s.value}</div>
              </div>
            ))}
          </div>

          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-3 sm:p-3.5">
            {previewTab === 'cards' && (
              <div key="cards" className="anim-fade space-y-2">
                {items.length ? (
                  items
                    .slice(0, 25)
                    .map((it, idx) => <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} i={Math.min(idx, 10)} />)
                ) : (
                  <EmptyState
                    icon={<AppIcon icon={RssIcon} />}
                    title="还没有条目"
                    hint="点击左侧网页标题或顶部「智能框选」即可预览条目。"
                  />
                )}
              </div>
            )}

            {previewTab === 'xml' && (
              <div key="xml" className="anim-fade overflow-hidden rounded-[14px] border border-border bg-code">
                <div className="flex items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-3.5">
                  <span className="flex items-center gap-1.5 font-mono text-[11px] text-faint">
                    <AppIcon icon={CodeIcon} className="size-3.5" /> feed.xml · RSS 2.0
                  </span>
                  <IconButton size="xs" aria-label="复制 XML" disabled={!rssXML} onClick={() => copyText(rssXML, '已复制 XML')}>
                    <AppIcon icon={Copy01Icon} />
                  </IconButton>
                </div>
                <pre className="thin-scroll overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-foreground">
                  {rssXML || '<!-- 选取条目后将生成标准 RSS 2.0 XML -->'}
                </pre>
              </div>
            )}

            {previewTab === 'selectors' && (
              <div key="selectors" className="anim-fade space-y-3">
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-[3px] border border-foreground/40" />
                      条目容器
                    </span>
                    <span className="font-mono text-faint">item_selector</span>
                  </label>
                  <TextInput size="sm" value={manItem} onValueChange={setManItem} placeholder="如 article.post" className="font-mono" />
                </div>
                <div className="h-px bg-border" />
                {VS_FIELD_ORDER.map((k) => {
                  const meta = VS_FIELD_META[k]
                  const has = Boolean(fields[k]?.path)
                  return (
                    <div key={k} className="space-y-1.5">
                      <label className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{ background: meta.color }} />
                          {meta.label}
                          {has && <AppIcon icon={Tick02Icon} className="size-3 text-ok" />}
                        </span>
                        <span className="font-mono text-faint">{k}</span>
                      </label>
                      <TextInput
                        size="sm"
                        value={manFields[k]}
                        onValueChange={(v) => setManFields((prev) => ({ ...prev, [k]: v }))}
                        placeholder="相对 CSS 选择器"
                        className="font-mono"
                        end={
                          has ? (
                            <IconButton size="xs" aria-label={`清除${meta.label}`} onClick={() => clearField(k)}>
                              <AppIcon icon={Cancel01Icon} />
                            </IconButton>
                          ) : undefined
                        }
                      />
                    </div>
                  )
                })}
                <QuietButton size="md" className="w-full" onClick={applyManualSelectors}>
                  应用规则并重新框选
                </QuietButton>
              </div>
            )}
          </div>

          {/* Create footer */}
          <div className="hairline-t space-y-3 bg-surface/40 p-3 sm:p-4">
            {createdRssUrl && (
              <div className="anim-rise">
                <CopyField
                  label={
                    <span className="flex items-center gap-1.5 text-ok">
                      <AppIcon icon={CheckmarkCircle02Icon} className="size-3.5" /> 订阅已生成
                    </span>
                  }
                  value={createdRssUrl}
                  copyLabel="已复制 RSS"
                />
              </div>
            )}

            <TextInput value={feedName} onValueChange={setFeedName} placeholder="订阅名称" />

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <Switch size="sm" label="抓取全文" checked={fullText} onChange={setFullText} />
              <Switch size="sm" label="图片中转" checked={proxyMedia} onChange={setProxyMedia} />
            </div>

            <GlassButton
              aria-label="生成 RSS 订阅"
              size="md"
              material="tinted"
              className={`w-full ${GLASS.accent}`}
              disabled={items.length === 0 || saving || !sessionId}
              onClick={handleConfirm}
            >
              {saving
                ? '生成中…'
                : items.length > 0
                  ? `生成 RSS（${items.length} 条）`
                  : '请先点选条目'}
            </GlassButton>
          </div>
        </aside>
      </div>
    </div>
  )
}
