import { useState, useRef, useEffect, type MouseEvent as ReactMouseEvent } from 'react'
import { ChevronDown, MonitorPlay, Sparkles } from 'lucide-react'
import type { DesignNode } from '../../types/design'
import { DesignRenderer } from '../canvas/DesignRenderer'

interface CanvasAreaProps {
  activeTool: string
  isAIMode: boolean
  onToggleAIMode: () => void
  currentDesign: DesignNode | null
}

export function CanvasArea({ activeTool, isAIMode, onToggleAIMode, currentDesign }: CanvasAreaProps) {
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const lastMousePos = useRef({ x: 0, y: 0 })
  const containerRef = useRef<HTMLDivElement>(null)

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    // Only allow panning if 'hand' tool is active, or middle mouse button is pressed, or spacebar + left click
    if (activeTool === 'hand' || e.button === 1 || (e.button === 0 && e.altKey)) {
      setIsDragging(true)
      lastMousePos.current = { x: e.clientX, y: e.clientY }
    }
  }

  const handleMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!isDragging) return

    const dx = e.clientX - lastMousePos.current.x
    const dy = e.clientY - lastMousePos.current.y

    setPosition(prev => ({
      x: prev.x + dx,
      y: prev.y + dy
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
        // Zoom
        e.preventDefault() // Prevent browser zoom
        const zoomSensitivity = 0.005
        const delta = -e.deltaY * zoomSensitivity
        
        setScale(prev => {
          const newScale = prev * Math.exp(delta)
          // Constrain scale between 10% and 500%
          return Math.min(Math.max(newScale, 0.1), 5)
        })
      } else {
        // Pan
        setPosition(prev => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY
        }))
      }
    }

    // Use passive: false to allow e.preventDefault()
    container.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      container.removeEventListener('wheel', handleWheel)
    }
  }, [])

  const isPanningAllowed = activeTool === 'hand'

  return (
    <div 
      ref={containerRef}
      className={`flex-1 flex flex-col relative overflow-hidden ${isPanningAllowed ? 'cursor-grab active:cursor-grabbing' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >    {/* Floating Top Header (Hidden in AI Mode) */}
      {!isAIMode && (
        <header className="absolute top-2 sm:top-4 left-2 sm:left-6 right-2 sm:right-6 h-12 sm:h-14 bg-brand-light/95 backdrop-blur-sm border border-brand-mid/20 rounded-xl flex items-center justify-between px-3 sm:px-6 shadow-sm z-20 transition-all duration-500">
          <div className="flex items-center gap-2 sm:gap-3 overflow-hidden">
            <span className="font-serif text-sm sm:text-xl font-medium tracking-tight truncate max-w-[120px] sm:max-w-[300px]">Brand Identity Draft</span>
            <span className="hidden sm:inline-block bg-brand-mid/20 text-brand-dark text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0">Draft</span>
            <ChevronDown className="h-4 w-4 text-brand-mid cursor-pointer hover:text-brand-dark transition-colors shrink-0" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center -space-x-2 mr-4">
              <div className="w-7 h-7 rounded-full bg-brand-blue border-2 border-brand-light flex items-center justify-center text-[10px] text-brand-light font-bold z-20">S</div>
              <div className="w-7 h-7 rounded-full bg-brand-green border-2 border-brand-light flex items-center justify-center text-[10px] text-brand-light font-bold z-10">M</div>
            </div>
            
            <button className="text-brand-dark hover:bg-brand-mid/20 p-2 rounded-md transition-colors flex items-center gap-2 text-sm font-medium">
              <MonitorPlay className="h-4 w-4" />
              <span className="hidden lg:inline">Present</span>
            </button>
            
            <div className="hidden sm:block w-px h-4 bg-brand-mid/30" />
            
            <button className="bg-brand-orange hover:bg-brand-orange/90 text-brand-light px-3 py-1.5 sm:px-4 sm:py-2 rounded-md text-xs sm:text-sm font-medium transition-colors shadow-sm">
              Share
            </button>
          </div>
        </header>
      )}

      {isAIMode && (
        <button 
          onClick={onToggleAIMode}
          className="absolute top-4 sm:top-6 left-4 sm:left-6 bg-brand-dark text-brand-light hover:bg-brand-dark/90 px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 shadow-lg z-20 transition-all hover:scale-105"
        >
          {"<- Back to Design Mode"}
        </button>
      )}

      {/* Canvas Background with Dot Grid */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-[0.15]"
        style={{
          backgroundImage: 'radial-gradient(#141413 1px, transparent 1px)',
          backgroundSize: `${24 * scale}px ${24 * scale}px`,
          backgroundPosition: `${position.x}px ${position.y}px`
        }}
      />

      {/* Canvas Content */}
      <div className="flex-1 flex items-center justify-center z-10 w-full h-full relative">
        <div 
          className="absolute origin-center transition-transform duration-75 ease-out will-change-transform"
          style={{ 
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
          }}
        >
          {/* Mockup Frame or Generated Design */}
          {currentDesign ? (
            <DesignRenderer node={currentDesign} />
          ) : (
            <div className="w-[900px] h-[600px] bg-brand-light shadow-2xl relative ring-1 ring-brand-mid/10 rounded-sm overflow-hidden flex flex-col items-center justify-center border-2 border-dashed border-brand-mid/30">
              <div className="w-16 h-16 rounded-full bg-brand-subtle flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-brand-orange" />
              </div>
              <h2 className="font-serif text-2xl text-brand-dark font-medium mb-2">Empty Canvas</h2>
              <p className="text-brand-mid text-sm max-w-sm text-center">
                Use the AI Design Assistant in the sidebar to generate your first layout, or start drawing manually.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Zoom Indicator (Optional) */}
      <div className="absolute bottom-6 right-6 bg-brand-light/90 backdrop-blur-sm border border-brand-mid/20 rounded-lg px-3 py-1.5 text-xs font-medium text-brand-dark shadow-sm z-20 pointer-events-none">
        {Math.round(scale * 100)}%
      </div>
    </div>
  )
}

