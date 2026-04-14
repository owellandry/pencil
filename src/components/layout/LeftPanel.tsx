import { Search, Plus, Frame, Component, Image as ImageIcon, Type, ChevronLeft, ChevronRight } from 'lucide-react'
import { LayerItem } from '../shared/LayerItem'

interface LeftPanelProps {
  collapsed: boolean
  onToggleCollapsed: () => void
}

export function LeftPanel({ collapsed, onToggleCollapsed }: LeftPanelProps) {
  return (
    <aside className={`bg-brand-light border-r border-brand-mid/20 flex flex-col z-10 shrink-0 shadow-[4px_0_24px_rgba(20,20,19,0.03)] relative transition-[width] duration-200 ${collapsed ? 'w-16' : 'w-64'}`}>
      <div className={`h-14 flex items-center border-b border-brand-mid/20 ${collapsed ? 'px-2 justify-center' : 'px-5'}`}>
        {!collapsed && <h2 className="font-serif text-lg font-medium tracking-tight">Layers</h2>}
        {!collapsed && (
          <button className="ml-auto text-brand-mid hover:text-brand-dark transition-colors">
            <Plus className="h-4 w-4" />
          </button>
        )}
        <button
          onClick={onToggleCollapsed}
          className={`${collapsed ? '' : 'ml-2'} text-brand-mid hover:text-brand-dark transition-colors`}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-4 border-b border-brand-mid/10">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-brand-mid" />
            <input 
              type="text" 
              placeholder="Search layers..." 
              className="w-full bg-brand-subtle/50 border border-brand-mid/30 rounded-md pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all placeholder:text-brand-mid"
            />
          </div>
        </div>
      )}

      {!collapsed ? (
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          <LayerItem icon={<Frame />} name="Hero Section" isOpen active />
          <div className="pl-4 space-y-0.5">
            <LayerItem icon={<ImageIcon />} name="Background Image" />
            <LayerItem icon={<Type />} name="Main Headline" />
            <LayerItem icon={<Type />} name="Subtitle" />
            <LayerItem icon={<Component />} name="Primary Button" />
          </div>
          
          <LayerItem icon={<Frame />} name="Features Grid" />
          <LayerItem icon={<Frame />} name="Footer" />
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center py-4 gap-3">
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Frame className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Type className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <ImageIcon className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Search className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  )
}
