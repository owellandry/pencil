import React from 'react'

interface ToolButtonProps {
  icon: React.ReactElement<{ className?: string; strokeWidth?: number }>
  active: boolean
  onClick: () => void
  highlight?: boolean
}

export function ToolButton({ icon, active, onClick, highlight }: ToolButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`h-10 w-10 rounded-xl flex items-center justify-center transition-all duration-200 ${
        active 
          ? highlight 
            ? 'bg-brand-orange text-brand-light shadow-md scale-105 ring-2 ring-brand-orange/50 ring-offset-2 ring-offset-brand-dark' 
            : 'bg-brand-orange text-brand-light shadow-md scale-105'
          : highlight
            ? 'text-brand-orange hover:bg-brand-orange/10 hover:scale-105'
            : 'text-brand-mid hover:text-brand-light hover:bg-brand-mid/20'
      }`}
    >
      {React.cloneElement(icon, { 
        className: 'h-5 w-5',
        strokeWidth: active ? 2.5 : 2
      })}
    </button>
  )
}
