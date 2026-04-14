import {
  MousePointer2,
  Square,
  PenTool,
  Type,
  Hand,
  MessageSquare,
  Frame,
  Sparkles,
  Settings2
} from 'lucide-react'
import { ToolButton } from '../shared/ToolButton'

interface LeftToolbarProps {
  activeTool: string
  setActiveTool: (tool: string) => void
  showAIChat: boolean
  setShowAIChat: (show: boolean) => void
}

export function LeftToolbar({ activeTool, setActiveTool, showAIChat, setShowAIChat }: LeftToolbarProps) {
  return (
    <aside className="w-14 bg-brand-dark flex flex-col items-center py-6 gap-6 z-20 shrink-0 shadow-xl">
      <div className="w-8 h-8 rounded-lg bg-brand-orange text-brand-light flex items-center justify-center font-serif font-bold text-lg mb-4 shadow-sm">
        A
      </div>
      
      <div className="flex flex-col gap-2 w-full px-2">
        <ToolButton icon={<MousePointer2 />} active={activeTool === 'pointer'} onClick={() => setActiveTool('pointer')} />
        <ToolButton icon={<Frame />} active={activeTool === 'frame'} onClick={() => setActiveTool('frame')} />
        <ToolButton icon={<Square />} active={activeTool === 'shape'} onClick={() => setActiveTool('shape')} />
        <ToolButton icon={<PenTool />} active={activeTool === 'pen'} onClick={() => setActiveTool('pen')} />
        <ToolButton icon={<Type />} active={activeTool === 'text'} onClick={() => setActiveTool('text')} />
      </div>

      <div className="w-8 h-px bg-brand-mid/20 my-2" />

      <div className="flex flex-col gap-2 w-full px-2">
        <ToolButton icon={<Hand />} active={activeTool === 'hand'} onClick={() => setActiveTool('hand')} />
        <ToolButton icon={<MessageSquare />} active={activeTool === 'comment'} onClick={() => setActiveTool('comment')} />
        <ToolButton 
          icon={<Sparkles />} 
          active={showAIChat} 
          onClick={() => setShowAIChat(!showAIChat)} 
          highlight 
        />
      </div>

      <div className="mt-auto mb-2 flex flex-col gap-4 items-center">
        <button className="text-brand-mid hover:text-brand-light transition-colors">
          <Settings2 className="h-5 w-5" />
        </button>
        <div className="w-8 h-8 rounded-full bg-brand-green border-2 border-brand-dark flex items-center justify-center text-xs text-brand-light font-bold shadow-sm">
          U
        </div>
      </div>
    </aside>
  )
}
