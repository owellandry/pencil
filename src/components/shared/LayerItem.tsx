import React from 'react'
import { ChevronRight } from 'lucide-react'

interface LayerItemProps {
  icon: React.ReactNode
  name: string
  isOpen?: boolean
  active?: boolean
}

export function LayerItem({ icon, name, isOpen = false, active = false }: LayerItemProps) {
  return (
    <div className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
      active ? 'bg-brand-subtle text-brand-dark font-medium' : 'text-brand-mid hover:bg-brand-subtle/50 hover:text-brand-dark'
    }`}>
      <div className={`transition-transform ${isOpen ? 'rotate-90' : ''}`}>
        <ChevronRight className="h-3.5 w-3.5 opacity-50" />
      </div>
      {React.cloneElement(icon as React.ReactElement<any>, { className: 'h-3.5 w-3.5' })}
      <span className="text-sm truncate">{name}</span>
    </div>
  )
}