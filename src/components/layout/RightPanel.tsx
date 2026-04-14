import { useState } from 'react'
import { MoreHorizontal, Plus, Eye, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react'
import { AccordionSection } from '../shared/AccordionSection'
import { PropertyInput } from '../shared/PropertyInput'

interface RightPanelProps {
  collapsed: boolean
  onToggleCollapsed: () => void
}

export function RightPanel({ collapsed, onToggleCollapsed }: RightPanelProps) {
  const [activeTab, setActiveTab] = useState('design')

  return (
    <aside className={`bg-brand-light border-l border-brand-mid/20 flex flex-col z-20 shrink-0 shadow-[-4px_0_24px_rgba(20,20,19,0.03)] relative transition-[width] duration-200 ${collapsed ? 'w-16' : 'w-[300px]'}`}>
      <div className={`h-14 flex items-center border-b border-brand-mid/10 ${collapsed ? 'px-2 justify-center' : 'px-2'}`}>
        {!collapsed ? (
          <div className="flex p-2 w-full">
            <button 
              onClick={() => setActiveTab('design')}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'design' 
                  ? 'bg-brand-subtle text-brand-dark shadow-sm' 
                  : 'text-brand-mid hover:text-brand-dark'
              }`}
            >
              Design
            </button>
            <button 
              onClick={() => setActiveTab('prototype')}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'prototype' 
                  ? 'bg-brand-subtle text-brand-dark shadow-sm' 
                  : 'text-brand-mid hover:text-brand-dark'
              }`}
            >
              Prototype
            </button>
          </div>
        ) : (
          <SlidersHorizontal className="h-4 w-4 text-brand-mid" />
        )}

        <button
          onClick={onToggleCollapsed}
          className={`${collapsed ? 'absolute top-4 right-2' : 'absolute top-4 right-2'} text-brand-mid hover:text-brand-dark transition-colors`}
        >
          {collapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed ? (
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'design' && (
            <div className="divide-y divide-brand-mid/10">
              <AccordionSection title="Geometry" actionIcon={<MoreHorizontal className="h-4 w-4 text-brand-mid" />}>
                <div className="grid grid-cols-2 gap-3">
                  <PropertyInput label="X" value="120" />
                  <PropertyInput label="Y" value="84" />
                  <PropertyInput label="W" value="900" />
                  <PropertyInput label="H" value="600" />
                  <PropertyInput label="R" value="0°" />
                  <PropertyInput label="Radius" value="2" />
                </div>
              </AccordionSection>

              <AccordionSection title="Fill" actionIcon={<Plus className="h-4 w-4" />}>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded border border-brand-mid/30 bg-brand-light shadow-sm"></div>
                  <input 
                    type="text" 
                    defaultValue="faf9f5" 
                    className="flex-1 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 py-1 text-sm font-mono focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all"
                  />
                  <span className="text-sm text-brand-mid w-10 text-right">100%</span>
                  <Eye className="h-4 w-4 text-brand-mid cursor-pointer" />
                </div>
              </AccordionSection>

              <AccordionSection title="Stroke" actionIcon={<Plus className="h-4 w-4" />}>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded border border-brand-mid/30 bg-brand-mid shadow-sm"></div>
                  <input 
                    type="text" 
                    defaultValue="b0aea5" 
                    className="flex-1 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 py-1 text-sm font-mono focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all"
                  />
                  <span className="text-sm text-brand-mid w-10 text-right">10%</span>
                  <Eye className="h-4 w-4 text-brand-mid cursor-pointer" />
                </div>
                <div className="flex items-center justify-between mt-2 text-sm">
                  <span className="text-brand-mid">Weight</span>
                  <input 
                    type="text" 
                    defaultValue="1" 
                    className="w-16 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 py-1 text-sm text-center focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all"
                  />
                </div>
              </AccordionSection>

              <AccordionSection title="Export" actionIcon={<Plus className="h-4 w-4" />}>
                <button className="w-full py-2 bg-brand-subtle border border-brand-mid/20 rounded-md text-sm font-medium hover:bg-brand-mid/10 transition-colors">
                  Export Frame
                </button>
              </AccordionSection>
            </div>
          )}
          {activeTab === 'prototype' && (
            <div className="p-5 text-sm text-brand-mid font-serif italic">
              Prototype interactions will appear here.
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center py-4 gap-3">
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <MoreHorizontal className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  )
}
