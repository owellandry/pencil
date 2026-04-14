import React from 'react'
import { ChevronRight } from 'lucide-react'

interface LayerItemProps {
  icon: React.ReactElement<{ className?: string }>
  name: string
  depth: number
  hasChildren?: boolean
  isOpen?: boolean
  active?: boolean
  onToggle?: () => void
  onSelect?: () => void
  subtitle?: string
}

export function LayerItem({
  icon,
  name,
  depth,
  hasChildren = false,
  isOpen = false,
  active = false,
  onToggle,
  onSelect,
  subtitle,
}: LayerItemProps) {
  return (
    <div
      className={`group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
        active
          ? 'bg-brand-subtle text-brand-dark font-medium'
          : 'text-brand-mid hover:bg-brand-subtle/50 hover:text-brand-dark'
      }`}
      style={{ paddingLeft: `${8 + depth * 12}px` }}
      onClick={onSelect}
    >
      <div className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
        {hasChildren ? (
          <button
            type="button"
            className="flex items-center justify-center h-4 w-4 rounded hover:bg-brand-mid/10"
            onClick={(event) => {
              event.stopPropagation()
              onToggle?.()
            }}
          >
            <ChevronRight className={`h-3.5 w-3.5 opacity-60 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
          </button>
        ) : (
          <span className="block h-1.5 w-1.5 rounded-full bg-brand-mid/60 group-hover:bg-brand-dark/60" />
        )}
      </div>
      {React.cloneElement(icon, { className: 'h-3.5 w-3.5' })}
      <span className="text-sm truncate flex-1">{name}</span>
      {subtitle && <span className="text-[10px] uppercase tracking-wider text-brand-mid/90">{subtitle}</span>}
    </div>
  )
}
