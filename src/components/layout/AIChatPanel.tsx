import { useEffect, useRef, useState } from 'react'
import { BrainCircuit, ChevronDown, Loader2, Send, Wand2, X } from 'lucide-react'
import type { DesignNode } from '../../types/design'
import { generateDesignFromPrompt, generateNodeFromPrompt } from '../../server/openrouter'

interface Message {
  role: 'user' | 'assistant'
  content: string
  reasoning?: string
  rawContent?: string
  isThinkingExpanded?: boolean
}

interface AIChatPanelProps {
  onDesignGenerated: (design: DesignNode) => void
  onDesignPreview?: (design: DesignNode) => void
  currentDesign: DesignNode | null
  aiEditTargetNode: DesignNode | null
  onClearAIEditTarget: () => void
}

function mergeClassNames(...values: Array<string | undefined>): string | undefined {
  const seen = new Set<string>()
  const merged: string[] = []

  for (const value of values) {
    if (!value?.trim()) {
      continue
    }

    for (const token of value.trim().split(/\s+/)) {
      if (!token || seen.has(token)) {
        continue
      }

      seen.add(token)
      merged.push(token)
    }
  }

  return merged.length > 0 ? merged.join(' ') : undefined
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

function collectNodeIds(node: DesignNode, bucket: Set<string> = new Set()): Set<string> {
  if (node.id) {
    bucket.add(node.id)
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      collectNodeIds(child, bucket)
    }
  }

  return bucket
}

function assignUniqueIds(
  node: DesignNode,
  takenIds: Set<string>,
  fallbackSeed = 'node'
): DesignNode {
  const seed = slugify(node.id || node.name || fallbackSeed) || slugify(fallbackSeed) || 'node'
  let nextId = seed
  let count = 2

  while (takenIds.has(nextId)) {
    nextId = `${seed}-${count}`
    count += 1
  }

  takenIds.add(nextId)

  const nextChildren = Array.isArray(node.children)
    ? node.children.map((child, index) =>
        assignUniqueIds(child, takenIds, `${nextId}-child-${index + 1}`)
      )
    : node.children

  return {
    ...node,
    id: nextId,
    children: nextChildren,
  }
}

function findNodePath(root: DesignNode, targetId: string): DesignNode[] | null {
  if (!targetId) {
    return null
  }

  if (root.id === targetId) {
    return [root]
  }

  if (!Array.isArray(root.children)) {
    return null
  }

  for (const child of root.children) {
    const childPath = findNodePath(child, targetId)
    if (childPath) {
      return [root, ...childPath]
    }
  }

  return null
}

function replaceNodeById(
  node: DesignNode,
  targetId: string,
  replacement: DesignNode
): { nextNode: DesignNode; replaced: boolean } {
  if (node.id === targetId) {
    return { nextNode: replacement, replaced: true }
  }

  if (!Array.isArray(node.children) || node.children.length === 0) {
    return { nextNode: node, replaced: false }
  }

  let replaced = false
  const nextChildren = node.children.map((child) => {
    const result = replaceNodeById(child, targetId, replacement)
    if (result.replaced) {
      replaced = true
    }
    return result.nextNode
  })

  if (!replaced) {
    return { nextNode: node, replaced: false }
  }

  return {
    nextNode: {
      ...node,
      children: nextChildren,
    },
    replaced: true,
  }
}

function summarizeNode(node: DesignNode): string {
  return JSON.stringify({
    id: node.id,
    name: node.name,
    type: node.type,
    className: node.className,
    content: node.content,
    iconName: node.iconName,
    childCount: node.children?.length || 0,
  })
}

function summarizeTopLevelViews(root: DesignNode): string {
  if (!Array.isArray(root.children) || root.children.length === 0) {
    return '[]'
  }

  return JSON.stringify(
    root.children.map((child) => ({
      id: child.id,
      name: child.name,
      type: child.type,
      className: child.className,
      childCount: child.children?.length || 0,
    }))
  )
}

function isLikelyAddViewRequest(userInstruction: string): boolean {
  const text = userInstruction.toLowerCase()

  const hasAddVerb =
    /\b(agrega|agregar|anade|anadir|crear|crea|nueva|nuevo|add|create|new)\b/i.test(text)
  const hasViewWord =
    /\b(vista|view|pantalla|screen|pagina|page|ruta|route)\b/i.test(text)

  return hasAddVerb && hasViewWord
}

function isLikelyMobileRequest(userInstruction: string): boolean {
  return /\b(mobile|movil|celular|telefono|phone|iphone|android|ios|app|aplicacion)\b/i.test(
    userInstruction
  )
}

function buildFullCanvasPrompt(userInstruction: string): string {
  const mobileRequest = isLikelyMobileRequest(userInstruction)

  return [
    'TASK_MODE: FULL_CANVAS',
    'Return one full canvas JSON object.',
    'If the request implies multiple views/pages, each view must be a direct child of the root container and arranged side by side.',
    'Never place one full view nested inside another full view.',
    'QUALITY_TARGET: Product-ready UI, not wireframe.',
    'Enforce strong hierarchy, clear spacing rhythm, and one obvious primary action per view.',
    'Use realistic, useful microcopy and interaction states (hover/focus/active/disabled).',
    ...(mobileRequest
      ? [
          'MOBILE_REQUEST: true',
          'Design native mobile screens, not a tiny desktop webpage.',
          'Use realistic app-screen structure and touch-friendly spacing.',
        ]
      : []),
    `USER_REQUEST: ${userInstruction}`,
  ].join('\n')
}

function buildTargetedEditPrompt(
  userInstruction: string,
  targetNode: DesignNode,
  currentDesign: DesignNode
): string {
  const path = targetNode.id ? findNodePath(currentDesign, targetNode.id) : null
  const parent = path && path.length >= 2 ? path[path.length - 2] : null
  const siblings = parent?.children?.map((child) => summarizeNode(child)) || []

  return [
    'TASK_MODE: EDIT_NODE',
    'Return ONLY the updated selected node as one JSON object.',
    'Do not return the full design.',
    'Do not edit unrelated sections.',
    'QUALITY_TARGET: Keep visual consistency and improve UX clarity for this node.',
    'Ensure spacing, typography, and color contrast fit the surrounding design.',
    'If the node is interactive, include meaningful states (hover/focus/active/disabled).',
    `SELECTED_NODE_ID: ${targetNode.id || 'unknown'}`,
    `SELECTED_NODE_TYPE: ${targetNode.type}`,
    `SELECTED_NODE_JSON: ${JSON.stringify(targetNode)}`,
    `PARENT_NODE_SUMMARY: ${parent ? summarizeNode(parent) : 'null'}`,
    `SIBLING_SUMMARY: ${JSON.stringify(siblings)}`,
    `CANVAS_STYLE_HINT: ${currentDesign.className || 'none'}`,
    `USER_CHANGE_REQUEST: ${userInstruction}`,
  ].join('\n')
}

function buildAddViewPrompt(userInstruction: string, currentDesign: DesignNode): string {
  const mobileRequest = isLikelyMobileRequest(userInstruction)

  return [
    'TASK_MODE: ADD_VIEW',
    'Return ONLY one new top-level view container JSON node.',
    'Do not return the full design and do not repeat existing views.',
    'The view must be self-contained and suitable to append as a sibling screen in a multi-view canvas.',
    'QUALITY_TARGET: Match existing style quality while introducing a clear purpose for the new view.',
    'Use clear hierarchy, realistic content blocks, and one dominant primary action.',
    'Avoid generic placeholder composition; produce a coherent, usable screen.',
    ...(mobileRequest
      ? [
          'MOBILE_REQUEST: true',
          'Return a full mobile app screen, not a small desktop section.',
        ]
      : []),
    `EXISTING_TOP_LEVEL_VIEWS: ${summarizeTopLevelViews(currentDesign)}`,
    `EXISTING_CANVAS_CLASSNAME: ${currentDesign.className || 'none'}`,
    `USER_REQUEST: ${userInstruction}`,
  ].join('\n')
}

function ensureViewNode(node: DesignNode): DesignNode {
  if (node.type !== 'container') {
    return {
      id: node.id,
      name: node.name || 'Generated View',
      type: 'container',
      className: 'w-full md:max-w-3xl shrink-0',
      children: [node],
    }
  }

  if (Array.isArray(node.children) && node.children.length === 1) {
    const onlyChild = node.children[0]
    const looksLikeWrapper = /\b(canvas|root|shell)\b/i.test(`${node.name || ''} ${node.id || ''}`)

    if (looksLikeWrapper && onlyChild.type === 'container') {
      return {
        ...onlyChild,
        className: mergeClassNames('w-full md:max-w-3xl shrink-0', onlyChild.className),
      }
    }
  }

  return {
    ...node,
    className: mergeClassNames('w-full md:max-w-3xl shrink-0', node.className),
  }
}

function looksLikeMultiViewCanvas(root: DesignNode): boolean {
  if (!Array.isArray(root.children) || root.children.length < 2) {
    return false
  }

  if (root.children.some((child) => child.type !== 'container')) {
    return false
  }

  const viewLikeCount = root.children.filter((child) =>
    /\b(view|vista|screen|page|login|home|dashboard|profile|settings)\b/i.test(
      `${child.name || ''} ${child.id || ''}`
    )
  ).length

  return viewLikeCount >= Math.max(1, Math.floor(root.children.length / 2))
}

function ensureCanvasForViews(currentDesign: DesignNode): DesignNode {
  const canvasClass =
    'w-max min-w-full flex flex-row flex-wrap items-start content-start gap-8 p-2 bg-transparent border-none shadow-none rounded-none'

  if (looksLikeMultiViewCanvas(currentDesign)) {
    return {
      ...currentDesign,
      className: mergeClassNames(canvasClass, currentDesign.className),
    }
  }

  const existingView = ensureViewNode(currentDesign)
  const usedIds = collectNodeIds(existingView)
  let canvasId = 'views-canvas'
  let suffix = 2
  while (usedIds.has(canvasId)) {
    canvasId = `views-canvas-${suffix}`
    suffix += 1
  }

  return {
    id: canvasId,
    name: 'Views Canvas',
    type: 'container',
    className: canvasClass,
    children: [existingView],
  }
}

function appendViewToDesign(currentDesign: DesignNode, newView: DesignNode): DesignNode {
  const canvas = ensureCanvasForViews(currentDesign)
  const usedIds = collectNodeIds(canvas)
  const uniqueNewView = assignUniqueIds(ensureViewNode(newView), usedIds, 'new-view')

  return {
    ...canvas,
    children: [...(canvas.children || []), uniqueNewView],
  }
}

export function AIChatPanel({
  onDesignGenerated,
  onDesignPreview,
  currentDesign,
  aiEditTargetNode,
  onClearAIEditTarget,
}: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content:
        'Hola. Estoy listo para generar o corregir tu diseno. Selecciona un elemento y usa "Pedir a IA" para editar solo esa seccion.',
    },
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollTop = messagesEndRef.current.scrollHeight
    }
  }, [messages])

  const getThinkingPreview = (message: Message): string => {
    const reasoning = message.reasoning?.trim()
    if (reasoning) {
      return reasoning
    }

    const rawContent = message.rawContent?.trim()
    if (!rawContent) {
      return ''
    }

    const thinkMatch = rawContent.match(/<think>([\s\S]*?)(?:<\/think>|$)/i)
    if (thinkMatch?.[1]?.trim()) {
      return thinkMatch[1].trim()
    }

    return rawContent.replace(/\s+/g, ' ').trim()
  }

  const getThinkingLabel = (message: Message): string => {
    if (message.reasoning?.trim()) {
      return 'Thinking trace'
    }

    if (message.rawContent?.trim()) {
      return 'Generation trace'
    }

    return 'Thinking'
  }

  const submitPrompt = async (rawPrompt: string) => {
    const userMessage = rawPrompt.trim()

    if (!userMessage || isLoading) {
      return
    }

    const canTargetEdit = Boolean(aiEditTargetNode?.id && currentDesign)
    const isAddViewFlow = Boolean(!canTargetEdit && currentDesign && isLikelyAddViewRequest(userMessage))

    const visibleUserMessage = canTargetEdit
      ? `[Elemento: ${aiEditTargetNode?.name || aiEditTargetNode?.id}] ${userMessage}`
      : isAddViewFlow
        ? `[Agregar vista] ${userMessage}`
        : userMessage

    setInput('')
    setIsLoading(true)

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: visibleUserMessage },
      { role: 'assistant', content: '', reasoning: '', rawContent: '', isThinkingExpanded: true },
    ])

    const pushStreamChunk = (chunk: { reasoning?: string; content?: string }) => {
      setMessages((prev) => {
        const next = [...prev]
        const lastMsg = { ...next[next.length - 1] }

        if (lastMsg && lastMsg.role === 'assistant') {
          if (chunk.reasoning) {
            lastMsg.reasoning = (lastMsg.reasoning || '') + chunk.reasoning
            lastMsg.isThinkingExpanded = true
          }
          if (chunk.content) {
            lastMsg.rawContent = (lastMsg.rawContent || '') + chunk.content

            if (!lastMsg.reasoning && lastMsg.rawContent.includes('<think>')) {
              const match = lastMsg.rawContent.match(/<think>([\s\S]*?)(?:<\/think>|$)/)
              if (match) {
                lastMsg.reasoning = match[1]
                lastMsg.isThinkingExpanded = true
              }
            }
          }

          next[next.length - 1] = lastMsg
          return next
        }

        return prev
      })
    }

    try {
      if (canTargetEdit && aiEditTargetNode?.id && currentDesign) {
        const promptForModel = buildTargetedEditPrompt(userMessage, aiEditTargetNode, currentDesign)
        const updatedNode = await generateNodeFromPrompt(promptForModel, {
          expectedRootId: aiEditTargetNode.id,
          onUpdate: pushStreamChunk,
        })

        const replacement = replaceNodeById(currentDesign, aiEditTargetNode.id, updatedNode)

        if (!replacement.replaced) {
          throw new Error('No se pudo encontrar el nodo objetivo para aplicar la edicion local.')
        }

        onDesignGenerated(replacement.nextNode)
        onClearAIEditTarget()

        setMessages((prev) => {
          const next = [...prev]
          const lastMsg = { ...next[next.length - 1] }
          if (lastMsg && lastMsg.role === 'assistant') {
            lastMsg.content =
              'Listo. Actualice solo el elemento seleccionado sin reescribir todo el canvas.'
            lastMsg.isThinkingExpanded = false
          }
          next[next.length - 1] = lastMsg
          return next
        })

        return
      }

      if (isAddViewFlow && currentDesign) {
        const promptForModel = buildAddViewPrompt(userMessage, currentDesign)
        const newView = await generateNodeFromPrompt(promptForModel, {
          onUpdate: pushStreamChunk,
        })

        const composedDesign = appendViewToDesign(currentDesign, newView)
        onDesignGenerated(composedDesign)

        setMessages((prev) => {
          const next = [...prev]
          const lastMsg = { ...next[next.length - 1] }
          if (lastMsg && lastMsg.role === 'assistant') {
            lastMsg.content =
              'Listo. Agregue una nueva vista como hermana de las existentes, sin anidarla dentro de otra.'
            lastMsg.isThinkingExpanded = false
          }
          next[next.length - 1] = lastMsg
          return next
        })

        return
      }

      const designJson = await generateDesignFromPrompt(
        buildFullCanvasPrompt(userMessage),
        pushStreamChunk,
        (previewDesign) => {
          onDesignPreview?.(previewDesign)
        }
      )

      onDesignGenerated(designJson)
      onClearAIEditTarget()

      setMessages((prev) => {
        const next = [...prev]
        const lastMsg = { ...next[next.length - 1] }
        if (lastMsg && lastMsg.role === 'assistant') {
          lastMsg.content = `Genere un nuevo diseno basado en: "${userMessage}".`
          lastMsg.isThinkingExpanded = false
        }
        next[next.length - 1] = lastMsg
        return next
      })
    } catch (error) {
      setMessages((prev) => {
        const next = [...prev]
        const lastMsg = { ...next[next.length - 1] }
        if (lastMsg && lastMsg.role === 'assistant') {
          lastMsg.content = `Hubo un error al generar el diseno: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`
          lastMsg.isThinkingExpanded = false
        }
        next[next.length - 1] = lastMsg
        return next
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-[340px] md:w-[400px] h-[calc(100vh-32px)] my-4 mr-4 bg-brand-light/95 backdrop-blur-xl border border-brand-mid/20 shadow-[0_8px_32px_rgba(20,20,19,0.08)] rounded-2xl flex flex-col z-30 shrink-0 relative overflow-hidden transition-all duration-500 animate-in slide-in-from-right-8">
      <div className="h-14 border-b border-brand-mid/10 flex items-center px-5 shrink-0 bg-brand-light">
        <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-brand-orange to-brand-blue flex items-center justify-center mr-3">
          <Wand2 className="h-3 w-3 text-brand-light" />
        </div>
        <h3 className="font-serif font-medium text-brand-dark">AI Design Assistant</h3>
      </div>

      <div ref={messagesEndRef} className="flex-1 overflow-y-auto p-5 space-y-6 scroll-smooth">
        {messages.map((msg, idx) => {
          const thinkingPreview = getThinkingPreview(msg)
          const showThinkingSection =
            msg.role === 'assistant' && (Boolean(thinkingPreview) || (isLoading && idx === messages.length - 1))
          const thinkingLabel = getThinkingLabel(msg)

          return (
            <div key={idx} className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : ''}`}>
              <div
                className={`px-4 py-3 rounded-2xl text-sm shadow-sm max-w-[90%] ${
                  msg.role === 'user'
                    ? 'bg-brand-dark text-brand-light rounded-tr-sm'
                    : 'bg-brand-subtle text-brand-dark rounded-tl-sm border border-brand-mid/10'
                }`}
              >
                {showThinkingSection && (
                  <div className="mb-3 rounded-xl border border-brand-mid/20 bg-brand-light/70">
                    <button
                      onClick={() => {
                        setMessages((prev) => {
                          const next = [...prev]
                          next[idx] = { ...next[idx], isThinkingExpanded: !next[idx].isThinkingExpanded }
                          return next
                        })
                      }}
                      className="w-full px-3 py-2.5 flex items-center justify-between text-left gap-2"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-brand-orange text-[13px]">
                        <BrainCircuit className="h-3.5 w-3.5" />
                        <span>{thinkingLabel}</span>
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-brand-mid transition-transform ${
                          msg.isThinkingExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <div
                      className={`transition-all duration-300 overflow-hidden ${
                        msg.isThinkingExpanded ? 'max-h-72 opacity-100' : 'max-h-0 opacity-0'
                      }`}
                    >
                      <div className="px-3 pb-3 text-[12px] leading-relaxed text-brand-mid border-t border-brand-mid/10 whitespace-pre-wrap overflow-y-auto max-h-64">
                        {thinkingPreview || 'Waiting for model trace...'}
                      </div>
                    </div>
                  </div>
                )}

                {msg.content}
                {!msg.content && msg.role === 'assistant' && isLoading && idx === messages.length - 1 && (
                  <div className="flex items-center gap-2 text-brand-mid/80 font-medium">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-orange" />
                    <span>{thinkingPreview ? 'Updating generation trace...' : 'Thinking...'}</span>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="p-4 bg-brand-light border-t border-brand-mid/10 shrink-0">
        {aiEditTargetNode && (
          <div className="mb-2 flex items-center justify-between rounded-lg border border-brand-orange/30 bg-brand-orange/10 px-2.5 py-1.5">
            <span className="text-xs text-brand-dark">
              Editando elemento con IA: <strong>{aiEditTargetNode.name || aiEditTargetNode.id}</strong>
            </span>
            <button
              onClick={onClearAIEditTarget}
              className="text-brand-mid hover:text-brand-dark transition-colors"
              title="Quitar contexto de elemento"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void submitPrompt(input)
              }
            }}
            placeholder={
              aiEditTargetNode
                ? 'Describe como quieres cambiar este elemento...'
                : 'Describe what you want to design...'
            }
            className="w-full h-24 bg-brand-subtle/50 border border-brand-mid/30 rounded-xl p-3 pr-10 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all placeholder:text-brand-mid resize-none"
            disabled={isLoading}
          />
          <button
            onClick={() => void submitPrompt(input)}
            disabled={isLoading || !input.trim()}
            className="absolute bottom-3 right-3 w-8 h-8 bg-brand-dark text-brand-light rounded-lg flex items-center justify-center hover:bg-brand-orange transition-colors shadow-sm disabled:opacity-50 disabled:hover:bg-brand-dark"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
