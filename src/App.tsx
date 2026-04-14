'use client'

import { useState } from 'react'
import { LeftToolbar } from './components/layout/LeftToolbar'
import { LeftPanel } from './components/layout/LeftPanel'
import { RightPanel } from './components/layout/RightPanel'
import { CanvasArea } from './components/layout/CanvasArea'
import { AIChatPanel } from './components/layout/AIChatPanel'
import type { DesignNode } from './types/design'

export default function App() {
  const [activeTool, setActiveTool] = useState('pointer')
  const [isAIMode, setIsAIMode] = useState(false)
  const [isLeftPanelCollapsed, setIsLeftPanelCollapsed] = useState(false)
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(false)
  
  // The dynamically generated design tree
  const [currentDesign, setCurrentDesign] = useState<DesignNode | null>(null)

  return (
    <div className="flex h-screen w-full bg-brand-subtle text-brand-dark font-sans overflow-hidden selection:bg-brand-orange/20 selection:text-brand-dark">
      {!isAIMode && (
        <>
          <LeftToolbar 
            activeTool={activeTool} 
            setActiveTool={setActiveTool} 
            showAIChat={isAIMode} 
            setShowAIChat={setIsAIMode} 
          />
          <LeftPanel
            collapsed={isLeftPanelCollapsed}
            onToggleCollapsed={() => setIsLeftPanelCollapsed((v) => !v)}
            currentDesign={currentDesign}
          />
        </>
      )}

      <main className={`flex-1 flex relative overflow-hidden ${isAIMode ? 'bg-brand-light' : 'bg-brand-subtle'} transition-colors duration-500`}>
        <CanvasArea 
          activeTool={activeTool} 
          isAIMode={isAIMode} 
          onToggleAIMode={() => setIsAIMode(!isAIMode)} 
          currentDesign={currentDesign}
        />
        {isAIMode && <AIChatPanel onDesignGenerated={setCurrentDesign} />}
      </main>

      {!isAIMode && (
        <RightPanel collapsed={isRightPanelCollapsed} onToggleCollapsed={() => setIsRightPanelCollapsed((v) => !v)} />
      )}
    </div>
  )
}
