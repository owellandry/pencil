'use client'

import { useMemo, useState } from 'react'
import { CanvasArea } from './components/layout/CanvasArea'
import { AIChatPanel } from './components/layout/AIChatPanel'
import type { DesignNode } from './types/design'

function findNodeById(root: DesignNode | null, targetId: string | null): DesignNode | null {
  if (!root || !targetId) {
    return null
  }

  if (root.id === targetId) {
    return root
  }

  if (!Array.isArray(root.children)) {
    return null
  }

  for (const child of root.children) {
    const result = findNodeById(child, targetId)
    if (result) {
      return result
    }
  }

  return null
}

function updateNodeById(
  node: DesignNode,
  nodeId: string,
  updater: (node: DesignNode) => DesignNode
): DesignNode {
  if (node.id === nodeId) {
    return updater(node)
  }

  if (!Array.isArray(node.children) || node.children.length === 0) {
    return node
  }

  let hasChildChanged = false
  const nextChildren = node.children.map((child) => {
    const nextChild = updateNodeById(child, nodeId, updater)
    if (nextChild !== child) {
      hasChildChanged = true
    }
    return nextChild
  })

  if (!hasChildChanged) {
    return node
  }

  return {
    ...node,
    children: nextChildren,
  }
}

export default function App() {
  const [currentDesign, setCurrentDesign] = useState<DesignNode | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [aiEditTargetNodeId, setAiEditTargetNodeId] = useState<string | null>(null)

  const selectedNode = useMemo(
    () => findNodeById(currentDesign, selectedNodeId),
    [currentDesign, selectedNodeId]
  )

  const aiEditTargetNode = useMemo(
    () => findNodeById(currentDesign, aiEditTargetNodeId),
    [currentDesign, aiEditTargetNodeId]
  )

  const handleDesignGenerated = (design: DesignNode) => {
    setCurrentDesign(design)
    setSelectedNodeId(design.id ?? null)
    setAiEditTargetNodeId(null)
  }

  const handleDesignPreview = (design: DesignNode) => {
    setCurrentDesign(design)
  }

  const handleUpdateSelectedNode = (updater: (node: DesignNode) => DesignNode) => {
    if (!selectedNodeId) {
      return
    }

    setCurrentDesign((prev) => {
      if (!prev) {
        return prev
      }

      return updateNodeById(prev, selectedNodeId, updater)
    })
  }

  const handleRequestAIForNode = (nodeId: string) => {
    setSelectedNodeId(nodeId)
    setAiEditTargetNodeId(nodeId)
  }

  return (
    <div className="flex h-screen w-full bg-brand-subtle text-brand-dark font-sans overflow-hidden selection:bg-brand-orange/20 selection:text-brand-dark">
      <main className="flex-1 flex relative overflow-hidden bg-brand-light">
        <CanvasArea
          currentDesign={currentDesign}
          selectedNodeId={selectedNodeId}
          selectedNode={selectedNode}
          onSelectNode={setSelectedNodeId}
          onUpdateSelectedNode={handleUpdateSelectedNode}
          onRequestAIForNode={handleRequestAIForNode}
        />

        <AIChatPanel
          onDesignGenerated={handleDesignGenerated}
          onDesignPreview={handleDesignPreview}
          currentDesign={currentDesign}
          aiEditTargetNode={aiEditTargetNode}
          onClearAIEditTarget={() => setAiEditTargetNodeId(null)}
        />
      </main>
    </div>
  )
}
