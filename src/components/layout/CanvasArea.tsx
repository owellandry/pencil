import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { Bot, Pencil, Sparkles, Wand2, X } from 'lucide-react'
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

function replaceClassToken(className: string, regex: RegExp, nextToken: string): string {
  const removed = className.replace(regex, ' ')
  return normalizeClassName(`${removed} ${nextToken}`.trim())
}

function matchClassToken(className: string, regex: RegExp): string {
  const match = className.match(regex)
  return match?.[0] || ''
}

export function CanvasArea({
  currentDesign,
  selectedNodeId,
  selectedNode,
  onSelectNode,
  onUpdateSelectedNode,
  onRequestAIForNode,
}: CanvasAreaProps) {
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [popover, setPopover] = useState<PopoverState>(null)
  const lastMousePos = useRef({ x: 0, y: 0 })
  const containerRef = useRef<HTMLDivElement>(null)

  const nodeClassName = selectedNode?.className || ''
  const textToken = useMemo(
    () => matchClassToken(nodeClassName, /\btext-brand-(dark|light|mid|orange|blue|green)\b/),
    [nodeClassName]
  )
  const bgToken = useMemo(
    () => matchClassToken(nodeClassName, /\bbg-brand-(dark|light|mid|subtle|orange|blue|green)(?:\/(?:5|10|20|30|40|50|60|70|80|90))?\b/),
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

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      setIsDragging(true)
      lastMousePos.current = { x: e.clientX, y: e.clientY }
    }
  }

  const handleMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!isDragging) return

    const dx = e.clientX - lastMousePos.current.x
    const dy = e.clientY - lastMousePos.current.y

    setPosition((prev) => ({
      x: prev.x + dx,
      y: prev.y + dy,
    }))

    lastMousePos.current = { x: e.clientX, y: e.clientY }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const zoomSensitivity = 0.005
        const delta = -e.deltaY * zoomSensitivity

        setScale((prev) => {
          const newScale = prev * Math.exp(delta)
          return Math.min(Math.max(newScale, 0.1), 5)
        })
      } else {
        setPosition((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }))
      }
    }

    container.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      container.removeEventListener('wheel', handleWheel)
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

  return (
    <div
      ref={containerRef}
      className={`flex-1 flex flex-col relative overflow-hidden ${isDragging ? 'cursor-grabbing' : 'cursor-default'}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className="absolute top-4 left-6 z-20 flex items-center gap-2 rounded-full bg-brand-dark text-brand-light px-4 py-2 text-sm shadow-lg">
        <Wand2 className="h-4 w-4 text-brand-orange" />
        <span>AI Canvas</span>
      </div>

      <div
        className="absolute inset-0 z-0 pointer-events-none opacity-[0.15]"
        style={{
          backgroundImage: 'radial-gradient(#141413 1px, transparent 1px)',
          backgroundSize: `${24 * scale}px ${24 * scale}px`,
          backgroundPosition: `${position.x}px ${position.y}px`,
        }}
      />

      <div
        className="flex-1 flex items-center justify-center z-10 w-full h-full relative"
        onClick={() => {
          onSelectNode(null)
          setPopover(null)
        }}
      >
        <div
          className="absolute origin-center transition-transform duration-75 ease-out will-change-transform"
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
          }}
        >
          {currentDesign ? (
            <DesignRenderer
              node={currentDesign}
              selectedNodeId={selectedNodeId}
              onSelectNode={handleNodeSelect}
            />
          ) : (
            <div className="w-[900px] h-[600px] bg-brand-light shadow-2xl relative ring-1 ring-brand-mid/10 rounded-sm overflow-hidden flex flex-col items-center justify-center border-2 border-dashed border-brand-mid/30">
              <div className="w-16 h-16 rounded-full bg-brand-subtle flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-brand-orange" />
              </div>
              <h2 className="font-serif text-2xl text-brand-dark font-medium mb-2">Empty Canvas</h2>
              <p className="text-brand-mid text-sm max-w-sm text-center">
                Describe a design in the AI panel to generate your first layout.
              </p>
            </div>
          )}
        </div>
      </div>

      {popover && selectedNode && selectedNodeId && (
        <div
          className="fixed z-40 w-[280px] rounded-xl border border-brand-mid/20 bg-brand-light shadow-2xl p-3"
          style={{ left: popover.x, top: popover.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs uppercase tracking-wider text-brand-mid">Elemento</div>
            <button
              className="text-brand-mid hover:text-brand-dark"
              onClick={() => setPopover(null)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="text-sm font-medium text-brand-dark truncate mb-3">
            {selectedNode.name || selectedNode.id || 'Nodo seleccionado'}
          </div>

          {popover.mode === 'actions' ? (
            <div className="grid gap-2">
              <button
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-brand-subtle text-brand-dark px-3 py-2 text-sm font-medium hover:bg-brand-mid/20 transition-colors"
                onClick={() => setPopover((prev) => (prev ? { ...prev, mode: 'edit' } : prev))}
              >
                <Pencil className="h-4 w-4" />
                Editar aquí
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
                Pedir a IA
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {(selectedNode.type === 'text' || selectedNode.type === 'button') && (
                <div>
                  <label className="block text-[11px] text-brand-mid mb-1">Texto</label>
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
                  <label className="block text-[11px] text-brand-mid mb-1">Imagen URL</label>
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
                  <label className="block text-[11px] text-brand-mid mb-1">Fondo</label>
                  <select
                    value={bgToken}
                    onChange={(event) =>
                      applyClassControl(/\bbg-brand-(dark|light|mid|subtle|orange|blue|green)(?:\/(?:5|10|20|30|40|50|60|70|80|90))?\b/g, event.target.value)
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
                  <label className="block text-[11px] text-brand-mid mb-1">Texto</label>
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
                    <label className="block text-[11px] text-brand-mid mb-1">Tipografía</label>
                    <select
                      value={fontFamilyToken}
                      onChange={(event) =>
                        applyClassControl(/\bfont-(sans|serif)\b/g, event.target.value)
                      }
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
                    <label className="block text-[11px] text-brand-mid mb-1">Tamaño</label>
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
                Volver a acciones
              </button>
            </div>
          )}
        </div>
      )}

      <div className="absolute bottom-6 right-6 bg-brand-light/90 backdrop-blur-sm border border-brand-mid/20 rounded-lg px-3 py-1.5 text-xs font-medium text-brand-dark shadow-sm z-20 pointer-events-none">
        {Math.round(scale * 100)}%
      </div>
    </div>
  )
}
