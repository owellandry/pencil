import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bot,
  Download,
  Layers3,
  Monitor,
  Pencil,
  RotateCcw,
  Smartphone,
  Sparkles,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { toPng } from 'html-to-image'
import type { DesignNode } from '../../types/design'
import { DesignRenderer } from '../canvas/DesignRenderer'

interface CanvasAreaProps {
  currentDesign: DesignNode | null
  selectedNodeId: string | null
  selectedNode: DesignNode | null
  onSelectNode: (nodeId: string | null) => void
  onUpdateSelectedNode: (updater: (node: DesignNode) => DesignNode) => void
  onRequestAIForNode: (nodeId: string) => void
}

type PopoverMode = 'actions' | 'edit'
type PopoverState = { x: number; y: number; mode: PopoverMode } | null
type ViewportOffset = { x: number; y: number }

interface PanSession {
  pointerId: number
  element: HTMLDivElement
  originX: number
  originY: number
  startX: number
  startY: number
}

interface CanvasView {
  key: string
  id: string
  name: string
  node: DesignNode
  isMobile: boolean
}

interface SceneItem {
  view: CanvasView
  index: number
  x: number
  y: number
}

const BG_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Dark', value: 'bg-brand-dark' },
  { label: 'Light', value: 'bg-brand-light' },
  { label: 'Mid', value: 'bg-brand-mid' },
  { label: 'Subtle', value: 'bg-brand-subtle' },
  { label: 'Orange', value: 'bg-brand-orange' },
  { label: 'Blue', value: 'bg-brand-blue' },
  { label: 'Green', value: 'bg-brand-green' },
]

const TEXT_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Dark', value: 'text-brand-dark' },
  { label: 'Light', value: 'text-brand-light' },
  { label: 'Mid', value: 'text-brand-mid' },
  { label: 'Orange', value: 'text-brand-orange' },
  { label: 'Blue', value: 'text-brand-blue' },
  { label: 'Green', value: 'text-brand-green' },
]

const FONT_FAMILY_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'Sans', value: 'font-sans' },
  { label: 'Serif', value: 'font-serif' },
]

const FONT_SIZE_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'SM', value: 'text-sm' },
  { label: 'Base', value: 'text-base' },
  { label: 'LG', value: 'text-lg' },
  { label: 'XL', value: 'text-xl' },
  { label: '2XL', value: 'text-2xl' },
  { label: '3XL', value: 'text-3xl' },
]

const MIN_VIEWPORT_ZOOM = 0.35
const MAX_VIEWPORT_ZOOM = 2.6

function normalizeClassName(value?: string): string {
  if (!value) {
    return ''
  }

  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
}

function mergeClassNames(...values: Array<string | undefined>): string {
  return values.filter(Boolean).join(' ').trim()
}

function replaceClassToken(className: string, regex: RegExp, nextToken: string): string {
  const removed = className.replace(regex, ' ')
  return normalizeClassName(`${removed} ${nextToken}`.trim())
}

function matchClassToken(className: string, regex: RegExp): string {
  const match = className.match(regex)
  return match?.[0] || ''
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
}

function looksLikeMultiViewRoot(node: DesignNode): boolean {
  if (node.type !== 'container' || !Array.isArray(node.children) || node.children.length < 2) {
    return false
  }

  const children = node.children
  if (children.some((child) => child.type !== 'container')) {
    return false
  }

  const rootName = `${node.id || ''} ${node.name || ''} ${node.className || ''}`.toLowerCase()
  const viewHints = /\b(view|views|vista|vistas|screen|screens|storyboard|deck|canvas|flow)\b/.test(rootName)
  const layoutHints = /\bflex-row|snap-x|overflow-x-auto|gap-\d+\b/.test(node.className || '')

  return viewHints || layoutHints
}

function looksLikeMobileView(node: DesignNode): boolean {
  const text = `${node.id || ''} ${node.name || ''} ${node.className || ''}`.toLowerCase()

  if (/\b(mobile|movil|phone|iphone|android|ios|app|screen|login|home|feed|profile)\b/.test(text)) {
    return true
  }

  return /\bmax-w-(xs|sm)|w-80|w-72|w-96|min-h-screen\b/.test(node.className || '')
}

function extractCanvasViews(currentDesign: DesignNode | null): CanvasView[] {
  if (!currentDesign) {
    return []
  }

  const rootChildren = Array.isArray(currentDesign.children) ? currentDesign.children : []

  if (looksLikeMultiViewRoot(currentDesign)) {
    return rootChildren.map((child, index) => ({
      key: `${child.id || `view-${index + 1}`}-${index}`,
      id: child.id || `view-${index + 1}`,
      name: child.name || `View ${index + 1}`,
      node: child,
      isMobile: looksLikeMobileView(child),
    }))
  }

  return [
    {
      key: `${currentDesign.id || 'design-root'}-0`,
      id: currentDesign.id || 'design-root',
      name: currentDesign.name || 'Primary View',
      node: currentDesign,
      isMobile: looksLikeMobileView(currentDesign),
    },
  ]
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function CanvasArea({
  currentDesign,
  selectedNodeId,
  selectedNode,
  onSelectNode,
  onUpdateSelectedNode,
  onRequestAIForNode,
}: CanvasAreaProps) {
  const [popover, setPopover] = useState<PopoverState>(null)
  const [activeViewKey, setActiveViewKey] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [presentationMode, setPresentationMode] = useState<'focus' | 'deck'>('focus')
  const [viewportZoom, setViewportZoom] = useState(1)
  const [viewportOffset, setViewportOffset] = useState<ViewportOffset>({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [isSpacePressed, setIsSpacePressed] = useState(false)
  const viewportRef = useRef<HTMLDivElement>(null)
  const viewRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const panSessionRef = useRef<PanSession | null>(null)

  const views = useMemo(() => extractCanvasViews(currentDesign), [currentDesign])
  const isMultiView = views.length > 1
  const activeFocusView = useMemo(
    () => views.find((view) => view.key === activeViewKey) || views[0] || null,
    [views, activeViewKey]
  )
  const activeFocusIndex = useMemo(() => {
    if (!activeFocusView) {
      return 0
    }
    return views.findIndex((view) => view.key === activeFocusView.key)
  }, [views, activeFocusView])
  const sceneItems = useMemo<SceneItem[]>(() => {
    if (!currentDesign || views.length === 0) {
      return []
    }

    if (!isMultiView || presentationMode === 'focus') {
      if (!activeFocusView) {
        return []
      }

      return [
        {
          view: activeFocusView,
          index: activeFocusIndex >= 0 ? activeFocusIndex : 0,
          x: 0,
          y: 0,
        },
      ]
    }

    const spacing = 140
    const widths = views.map((view) => (view.isMobile ? 470 : 1220))
    const totalWidth = widths.reduce((sum, width) => sum + width, 0) + spacing * Math.max(views.length - 1, 0)
    const startX = -totalWidth / 2

    let cursor = 0
    return views.map((view, index) => {
      const width = widths[index]
      const item: SceneItem = {
        view,
        index,
        x: startX + cursor + width / 2,
        y: 0,
      }
      cursor += width + spacing
      return item
    })
  }, [currentDesign, views, isMultiView, presentationMode, activeFocusView, activeFocusIndex])

  const nodeClassName = selectedNode?.className || ''
  const textToken = useMemo(
    () => matchClassToken(nodeClassName, /\btext-brand-(dark|light|mid|orange|blue|green)\b/),
    [nodeClassName]
  )
  const bgToken = useMemo(
    () =>
      matchClassToken(
        nodeClassName,
        /\bbg-brand-(dark|light|mid|subtle|orange|blue|green)(?:\/(?:5|10|20|30|40|50|60|70|80|90))?\b/
      ),
    [nodeClassName]
  )
  const fontFamilyToken = useMemo(
    () => matchClassToken(nodeClassName, /\bfont-(sans|serif)\b/),
    [nodeClassName]
  )
  const fontSizeToken = useMemo(
    () => matchClassToken(nodeClassName, /\btext-(sm|base|lg|xl|2xl|3xl)\b/),
    [nodeClassName]
  )

  useEffect(() => {
    if (isMultiView) {
      setPresentationMode('deck')
    } else {
      setPresentationMode('focus')
    }
  }, [isMultiView])

  useEffect(() => {
    setViewportZoom(1)
    setViewportOffset({ x: 0, y: 0 })
  }, [currentDesign?.id])

  useEffect(() => {
    if (views.length === 0) {
      setActiveViewKey(null)
      return
    }

    setActiveViewKey((prev) => {
      if (prev && views.some((view) => view.key === prev)) {
        return prev
      }
      return views[0].key
    })
  }, [views])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) {
      return
    }

    const onViewportWheel = (event: WheelEvent) => {
      event.preventDefault()
      event.stopPropagation()

      if (event.ctrlKey || event.metaKey) {
        const zoomDelta = event.deltaY < 0 ? 0.08 : -0.08

        setViewportZoom((prevZoom) => {
          const nextZoom = Math.max(MIN_VIEWPORT_ZOOM, Math.min(MAX_VIEWPORT_ZOOM, prevZoom + zoomDelta))
          if (nextZoom === prevZoom) return prevZoom

          const rect = viewport.getBoundingClientRect()
          const mouseX = event.clientX - rect.left - rect.width / 2
          const mouseY = event.clientY - rect.top - rect.height / 2

          setViewportOffset((prevOffset) => {
            const scaleRatio = nextZoom / prevZoom
            return {
              x: mouseX - (mouseX - prevOffset.x) * scaleRatio,
              y: mouseY - (mouseY - prevOffset.y) * scaleRatio,
            }
          })

          return nextZoom
        })
        return
      }

      if (event.shiftKey) {
        setViewportOffset((prev) => ({
          x: prev.x - event.deltaY * 0.9,
          y: prev.y,
        }))
        return
      }

      setViewportOffset((prev) => ({
        x: prev.x - event.deltaX * 0.9,
        y: prev.y - event.deltaY * 0.9,
      }))
    }

    viewport.addEventListener('wheel', onViewportWheel, { passive: false })

    return () => {
      viewport.removeEventListener('wheel', onViewportWheel)
    }
  }, [currentDesign?.id])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTypingTarget = Boolean(
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      )

      if (event.code === 'Space' && !isTypingTarget) {
        setIsSpacePressed(true)
        event.preventDefault()
      }
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        setIsSpacePressed(false)
      }
    }

    const onWindowBlur = () => {
      setIsSpacePressed(false)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onWindowBlur)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [])

  const handleNodeSelect = (payload: { nodeId: string; x: number; y: number }) => {
    onSelectNode(payload.nodeId)
    const margin = 16
    const width = 290
    const left = Math.min(payload.x, window.innerWidth - width - margin)
    const top = Math.min(payload.y, window.innerHeight - 280)
    setPopover({
      x: Math.max(margin, left),
      y: Math.max(margin, top),
      mode: 'actions',
    })
  }

  const setViewRef = (key: string) => (element: HTMLDivElement | null) => {
    viewRefs.current[key] = element
  }

  const stopPanSession = (pointerId?: number) => {
    const session = panSessionRef.current
    if (!session) {
      return
    }

    if (pointerId !== undefined && session.pointerId !== pointerId) {
      return
    }

    if (session.element.hasPointerCapture(session.pointerId)) {
      session.element.releasePointerCapture(session.pointerId)
    }

    panSessionRef.current = null
    setIsPanning(false)
  }

  const changeViewportZoom = (delta: number) => {
    setViewportZoom((prev) => {
      const next = Number((prev + delta).toFixed(2))
      return Math.max(MIN_VIEWPORT_ZOOM, Math.min(MAX_VIEWPORT_ZOOM, next))
    })
  }

  const handleViewportPointerDown: React.PointerEventHandler<HTMLDivElement> = (event) => {
    const isMiddleButton = event.button === 1
    const isSpaceDrag = event.button === 0 && isSpacePressed
    const isAltDrag = event.button === 0 && event.altKey
    const isBackgroundDrag =
      event.button === 0 && (!currentDesign || event.target === event.currentTarget)

    if (!isMiddleButton && !isSpaceDrag && !isAltDrag && !isBackgroundDrag) {
      return
    }

    event.preventDefault()
    event.stopPropagation()

    panSessionRef.current = {
      pointerId: event.pointerId,
      element: event.currentTarget,
      originX: viewportOffset.x,
      originY: viewportOffset.y,
      startX: event.clientX,
      startY: event.clientY,
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    setIsPanning(true)
  }

  const handleViewportPointerMove: React.PointerEventHandler<HTMLDivElement> = (event) => {
    const session = panSessionRef.current
    if (!session || session.pointerId !== event.pointerId) {
      return
    }

    event.preventDefault()
    event.stopPropagation()

    setViewportOffset({
      x: session.originX + (event.clientX - session.startX),
      y: session.originY + (event.clientY - session.startY),
    })
  }

  const handleViewportPointerUp: React.PointerEventHandler<HTMLDivElement> = (event) => {
    stopPanSession(event.pointerId)
  }

  const handleViewportPointerCancel: React.PointerEventHandler<HTMLDivElement> = (event) => {
    stopPanSession(event.pointerId)
  }

  const exportViewAsPng = async (view: CanvasView, index: number) => {
    const target = viewRefs.current[view.key]
    if (!target) {
      return
    }

    const filename = `${slugify(view.name || `view-${index + 1}`) || `view-${index + 1}`}.png`
    const dataUrl = await toPng(target, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: '#faf9f5',
    })

    downloadDataUrl(dataUrl, filename)
  }

  const handleExportAllViews = async () => {
    if (views.length === 0 || isExporting) {
      return
    }

    setIsExporting(true)

    try {
      for (let index = 0; index < views.length; index += 1) {
        await exportViewAsPng(views[index], index)
        await wait(140)
      }
    } catch (error) {
      console.error('[Canvas] Failed exporting PNG:', error)
    } finally {
      setIsExporting(false)
    }
  }

  const focusViewInDeck = (viewKey: string) => {
    setActiveViewKey(viewKey)
  }

  const updateSelectedNode = (updater: (node: DesignNode) => DesignNode) => {
    if (!selectedNode) {
      return
    }

    onUpdateSelectedNode(updater)
  }

  const applyClassControl = (regex: RegExp, nextToken: string) => {
    updateSelectedNode((node) => ({
      ...node,
      className: replaceClassToken(node.className || '', regex, nextToken),
    }))
  }

  const renderViewCard = (view: CanvasView, index: number, compact = false) => {
    const active = activeViewKey === view.key

    return (
      <article
        key={view.key}
        className={mergeClassNames(
          'group relative shrink-0 transition-all duration-300',
          compact ? 'w-auto' : 'w-full',
          active ? 'scale-[1.01]' : 'opacity-90 hover:opacity-100'
        )}
        onClick={(event) => {
          event.stopPropagation()
          setActiveViewKey(view.key)
        }}
      >
        <header className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-dark text-brand-light text-[11px] font-semibold">
              {index + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-brand-dark truncate">{view.name}</p>
              <p className="text-[11px] uppercase tracking-wide text-brand-mid">
                {view.isMobile ? 'Mobile view' : 'Desktop view'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={async (event) => {
              event.stopPropagation()
              setIsExporting(true)
              try {
                await exportViewAsPng(view, index)
              } catch (error) {
                console.error('[Canvas] Failed exporting one view:', error)
              } finally {
                setIsExporting(false)
              }
            }}
            className="inline-flex items-center gap-1 rounded-full border border-brand-mid/30 bg-brand-light px-2.5 py-1 text-[11px] text-brand-dark hover:border-brand-orange hover:text-brand-orange transition-colors disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> PNG
          </button>
        </header>

        <div
          ref={setViewRef(view.key)}
          className={mergeClassNames(
            'relative overflow-hidden bg-brand-light',
            view.isMobile
              ? 'w-[390px] max-w-[92vw] min-h-[780px] rounded-[2.2rem] border-[10px] border-brand-dark/90 shadow-[0_28px_70px_rgba(20,20,19,0.28)]'
              : 'w-[min(1100px,88vw)] min-h-[640px] rounded-3xl border border-brand-mid/20 shadow-[0_30px_70px_rgba(20,20,19,0.16)]',
            active ? 'ring-2 ring-brand-orange/70 ring-offset-4 ring-offset-brand-subtle' : ''
          )}
        >
          <DesignRenderer node={view.node} selectedNodeId={selectedNodeId} onSelectNode={handleNodeSelect} />
        </div>
      </article>
    )
  }

  const renderEmptyCanvasCard = () => (
    <div className="w-[min(1100px,88vw)] min-h-[640px] rounded-3xl border-2 border-dashed border-brand-mid/30 bg-brand-light/80 shadow-xl flex flex-col items-center justify-center text-center px-8">
      <div className="w-16 h-16 rounded-full bg-brand-subtle flex items-center justify-center mb-4">
        <Sparkles className="w-8 h-8 text-brand-orange" />
      </div>
      <h2 className="font-serif text-2xl text-brand-dark font-medium mb-2">Empty Canvas</h2>
      <p className="text-brand-mid text-sm max-w-md">
        Describe your idea in the AI panel. The studio will keep one focused design, and if you create more views, it switches to interactive deck mode.
      </p>
    </div>
  )

  return (
    <div
      className="flex-1 flex flex-col relative overflow-hidden"
      onClick={() => {
        onSelectNode(null)
        setPopover(null)
      }}
    >
      <div
        className="absolute inset-0 z-0 pointer-events-none opacity-[0.15]"
        style={{
          backgroundImage: 'radial-gradient(#141413 1px, transparent 1px)',
          backgroundSize: `${24 * viewportZoom}px ${24 * viewportZoom}px`,
          backgroundPosition: `${viewportOffset.x}px ${viewportOffset.y}px`,
        }}
      />

      <div className="relative z-20 px-6 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-full bg-brand-dark text-brand-light px-4 py-2 text-sm shadow-lg">
          <Wand2 className="h-4 w-4 text-brand-orange" />
          <span>AI Canvas Studio</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-full border border-brand-mid/30 bg-brand-light/90 backdrop-blur px-1.5 py-1">
            <button
              type="button"
              onClick={() => changeViewportZoom(-0.1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-brand-dark hover:bg-brand-subtle transition-colors"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setViewportZoom(1)
                setViewportOffset({ x: 0, y: 0 })
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium text-brand-dark hover:bg-brand-subtle transition-colors"
              title="Reset viewport"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {Math.round(viewportZoom * 100)}%
            </button>

            <button
              type="button"
              onClick={() => changeViewportZoom(0.1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-brand-dark hover:bg-brand-subtle transition-colors"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={!isMultiView}
            onClick={() => setPresentationMode((prev) => (prev === 'deck' ? 'focus' : 'deck'))}
            className="inline-flex items-center gap-2 rounded-full border border-brand-mid/30 bg-brand-light/90 backdrop-blur px-3 py-1.5 text-xs text-brand-dark hover:border-brand-orange hover:text-brand-orange transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title={isMultiView ? 'Toggle deck mode' : 'Deck mode is available when there are multiple views'}
          >
            <Layers3 className="h-3.5 w-3.5" />
            {presentationMode === 'deck' ? 'Deck Mode' : 'Focus Mode'}
          </button>

          <button
            type="button"
            disabled={!currentDesign || isExporting}
            onClick={() => void handleExportAllViews()}
            className="inline-flex items-center gap-2 rounded-full bg-brand-orange text-brand-light px-3.5 py-1.5 text-xs font-medium shadow-md hover:bg-brand-dark transition-colors disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {isExporting ? 'Exporting...' : isMultiView ? 'Export Views PNG' : 'Export PNG'}
          </button>
        </div>
      </div>

      <div className="relative z-10 flex-1 px-6 pb-6">
        <div
          ref={viewportRef}
          className={`relative h-full w-full overflow-hidden rounded-2xl touch-none select-none overscroll-none ${
            isPanning || isSpacePressed ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerCancel}
          title="Wheel pans the canvas. Ctrl/Cmd + wheel zooms. Space + drag or middle mouse drag to pan."
        >
          <div
            className={mergeClassNames(
              'absolute left-1/2 top-1/2 will-change-transform',
              isPanning ? '' : 'transition-transform duration-150'
            )}
            style={{
              transform: `translate3d(${viewportOffset.x}px, ${viewportOffset.y}px, 0) scale(${viewportZoom})`,
              transformOrigin: 'center center',
            }}
          >
            {currentDesign ? (
              sceneItems.map((item) => (
                <div
                  key={item.view.key}
                  className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                  style={{ transform: `translate3d(${item.x}px, ${item.y}px, 0)` }}
                >
                  {renderViewCard(item.view, item.index, true)}
                </div>
              ))
            ) : (
              <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2">
                {renderEmptyCanvasCard()}
              </div>
            )}
          </div>
        </div>
      </div>

      {isMultiView && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 max-w-[90vw] overflow-x-auto scrollbar-hide rounded-full border border-brand-mid/20 bg-brand-light/95 backdrop-blur px-2 py-1.5 shadow-lg">
          <div className="flex items-center gap-1.5">
            {views.map((view) => {
              const isActive = activeViewKey === view.key
              return (
                <button
                  key={view.key}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    focusViewInDeck(view.key)
                  }}
                  className={mergeClassNames(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-colors whitespace-nowrap',
                    isActive
                      ? 'bg-brand-dark text-brand-light'
                      : 'text-brand-dark hover:bg-brand-subtle'
                  )}
                >
                  {view.isMobile ? <Smartphone className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                  <span>{view.name}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {popover && selectedNode && selectedNodeId && (
        <div
          className="fixed z-40 w-[280px] rounded-xl border border-brand-mid/20 bg-brand-light shadow-2xl p-3"
          style={{ left: popover.x, top: popover.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs uppercase tracking-wider text-brand-mid">Element</div>
            <button className="text-brand-mid hover:text-brand-dark" onClick={() => setPopover(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="text-sm font-medium text-brand-dark truncate mb-3">
            {selectedNode.name || selectedNode.id || 'Selected node'}
          </div>

          {popover.mode === 'actions' ? (
            <div className="grid gap-2">
              <button
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-brand-subtle text-brand-dark px-3 py-2 text-sm font-medium hover:bg-brand-mid/20 transition-colors"
                onClick={() => setPopover((prev) => (prev ? { ...prev, mode: 'edit' } : prev))}
              >
                <Pencil className="h-4 w-4" />
                Edit here
              </button>
              <button
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-brand-dark text-brand-light px-3 py-2 text-sm font-medium hover:bg-brand-orange transition-colors"
                onClick={() => {
                  if (selectedNode.id) {
                    onRequestAIForNode(selectedNode.id)
                  }
                }}
              >
                <Bot className="h-4 w-4" />
                Ask AI
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {(selectedNode.type === 'text' || selectedNode.type === 'button') && (
                <div>
                  <label className="block text-[11px] text-brand-mid mb-1">Text</label>
                  <textarea
                    value={selectedNode.content || ''}
                    onChange={(event) =>
                      updateSelectedNode((node) => ({ ...node, content: event.target.value }))
                    }
                    className="w-full min-h-16 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                  />
                </div>
              )}

              {selectedNode.type === 'image' && (
                <div>
                  <label className="block text-[11px] text-brand-mid mb-1">Image URL</label>
                  <input
                    type="text"
                    value={selectedNode.src || ''}
                    onChange={(event) =>
                      updateSelectedNode((node) => ({ ...node, src: event.target.value }))
                    }
                    className="w-full h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-brand-mid mb-1">Background</label>
                  <select
                    value={bgToken}
                    onChange={(event) =>
                      applyClassControl(
                        /\bbg-brand-(dark|light|mid|subtle|orange|blue|green)(?:\/(?:5|10|20|30|40|50|60|70|80|90))?\b/g,
                        event.target.value
                      )
                    }
                    className="w-full h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                  >
                    {BG_OPTIONS.map((option) => (
                      <option key={option.label} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-brand-mid mb-1">Text Color</label>
                  <select
                    value={textToken}
                    onChange={(event) =>
                      applyClassControl(/\btext-brand-(dark|light|mid|orange|blue|green)\b/g, event.target.value)
                    }
                    className="w-full h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                  >
                    {TEXT_OPTIONS.map((option) => (
                      <option key={option.label} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(selectedNode.type === 'text' || selectedNode.type === 'button') && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-brand-mid mb-1">Font</label>
                    <select
                      value={fontFamilyToken}
                      onChange={(event) => applyClassControl(/\bfont-(sans|serif)\b/g, event.target.value)}
                      className="w-full h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                    >
                      {FONT_FAMILY_OPTIONS.map((option) => (
                        <option key={option.label} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-brand-mid mb-1">Size</label>
                    <select
                      value={fontSizeToken}
                      onChange={(event) =>
                        applyClassControl(/\btext-(sm|base|lg|xl|2xl|3xl)\b/g, event.target.value)
                      }
                      className="w-full h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                    >
                      {FONT_SIZE_OPTIONS.map((option) => (
                        <option key={option.label} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <button
                className="w-full rounded-lg border border-brand-mid/20 bg-brand-subtle px-3 py-1.5 text-xs text-brand-dark hover:bg-brand-mid/20 transition-colors"
                onClick={() => setPopover((prev) => (prev ? { ...prev, mode: 'actions' } : prev))}
              >
                Back to actions
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
