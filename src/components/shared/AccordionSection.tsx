import { useState, type ReactNode } from 'react'
import { ChevronUp } from 'lucide-react'

interface AccordionSectionProps {
  title: string
  actionIcon?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
}

export function AccordionSection({ title, actionIcon, children, defaultOpen = true }: AccordionSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <div className="flex flex-col">
      <div 
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-brand-subtle/30 transition-colors group select-none"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-2">
          <ChevronUp className={`h-4 w-4 text-brand-mid transition-transform duration-200 ${isOpen ? '' : 'rotate-180'}`} />
          <span className="font-serif font-medium text-brand-dark">{title}</span>
        </div>
        {actionIcon && (
          <div 
            className="text-brand-mid hover:text-brand-dark opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            {actionIcon}
          </div>
        )}
      </div>
      
      <div 
        className={`overflow-hidden transition-all duration-200 ease-in-out ${
          isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="p-4 pt-0">
          {children}
        </div>
      </div>
    </div>
  )
}
