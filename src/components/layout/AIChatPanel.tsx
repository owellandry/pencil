import { useEffect, useRef, useState } from 'react'
import { BrainCircuit, ChevronDown, Loader2, Send, Wand2, X } from 'lucide-react'
import type { DesignNode } from '../../types/design'
import { generateDesignFromPrompt } from '../../server/openrouter'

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

function buildTargetedEditPrompt(
  userInstruction: string,
  targetNode: DesignNode,
  currentDesign: DesignNode
): string {
  const targetNodeJson = JSON.stringify(targetNode)
  const designJson = JSON.stringify(currentDesign)

  return [
    'You are editing an EXISTING design JSON.',
    'IMPORTANT:',
    '- Keep the overall layout and structure intact unless explicitly requested.',
    '- Focus edits on the selected element and closely related local context.',
    '- Return ONLY one valid JSON object that represents the FULL updated design.',
    '',
    `SELECTED_NODE_ID: ${targetNode.id || 'unknown'}`,
    `SELECTED_NODE_NAME: ${targetNode.name || 'unnamed'}`,
    `SELECTED_NODE_TYPE: ${targetNode.type}`,
    `SELECTED_NODE_JSON: ${targetNodeJson}`,
    '',
    `USER_CHANGE_REQUEST: ${userInstruction}`,
    '',
    `CURRENT_DESIGN_JSON: ${designJson}`,
  ].join('\n')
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
      content: 'Hola. Estoy listo para generar o corregir tu diseño. Selecciona un elemento y elige "Pedir a IA" para editarlo con contexto.',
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

    const hasAiTarget = Boolean(aiEditTargetNode && currentDesign)
    const visibleUserMessage = hasAiTarget
      ? `[Elemento: ${aiEditTargetNode?.name || aiEditTargetNode?.id}] ${userMessage}`
      : userMessage

    const promptForModel =
      hasAiTarget && aiEditTargetNode && currentDesign
        ? buildTargetedEditPrompt(userMessage, aiEditTargetNode, currentDesign)
        : userMessage

    setInput('')
    setIsLoading(true)

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: visibleUserMessage },
      { role: 'assistant', content: '', reasoning: '', rawContent: '', isThinkingExpanded: true },
    ])

    try {
      const designJson = await generateDesignFromPrompt(
        promptForModel,
        (chunk) => {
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
        },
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
          lastMsg.content = hasAiTarget
            ? 'Listo. Actualicé el elemento seleccionado y refresqué el diseño.'
            : `Generé un nuevo diseño basado en: "${userMessage}".`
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
          lastMsg.content = `Hubo un error al generar el diseño: ${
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
                ? 'Describe cómo quieres cambiar este elemento...'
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
