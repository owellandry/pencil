import { useEffect, useRef, useState } from 'react'
import { Loader2, Send, Wand2, BrainCircuit } from 'lucide-react'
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
}

export function AIChatPanel({ onDesignGenerated }: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I can help you design or modify this layout. What would you like to create today?',
    },
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollTop = messagesEndRef.current.scrollHeight;
    }
  }, [messages])

  const submitPrompt = async (rawPrompt: string) => {
    const userMessage = rawPrompt.trim()

    if (!userMessage || isLoading) {
      return
    }

    console.log(`[AIChatPanel] User submitted prompt: "${userMessage}"`)

    setInput('')
    setIsLoading(true)

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: userMessage },
      { role: 'assistant', content: '', reasoning: '', rawContent: '', isThinkingExpanded: true }
    ])

    try {
      const designJson = await generateDesignFromPrompt(userMessage, (chunk) => {
        setMessages((prev) => {
          const newMessages = [...prev]
          const lastMsg = { ...newMessages[newMessages.length - 1] }

          if (lastMsg && lastMsg.role === 'assistant') {
            if (chunk.reasoning) {
              lastMsg.reasoning = (lastMsg.reasoning || '') + chunk.reasoning;
              lastMsg.isThinkingExpanded = true;
            }
            if (chunk.content) {
              lastMsg.rawContent = (lastMsg.rawContent || '') + chunk.content;

              if (!lastMsg.reasoning && lastMsg.rawContent.includes('<think>')) {
                const match = lastMsg.rawContent.match(/<think>([\s\S]*?)(?:<\/think>|$)/);
                if (match) {
                  lastMsg.reasoning = match[1];
                  lastMsg.isThinkingExpanded = true;
                }
              }

              const contentWithoutThink = lastMsg.rawContent.replace(/<think>[\s\S]*?(?:<\/think>|$)/, '').trim();
              if (contentWithoutThink.length > 0) {
                lastMsg.isThinkingExpanded = false;
              }
            }
            newMessages[newMessages.length - 1] = lastMsg;
            return newMessages;
          }
          return prev;
        });
      });

      onDesignGenerated(designJson)

      setMessages((prev) => {
        const newMessages = [...prev];
        const lastMsg = { ...newMessages[newMessages.length - 1] };
        if (lastMsg && lastMsg.role === 'assistant') {
          lastMsg.content = `I've generated a new design based on: "${userMessage}". It has been added to the canvas.`
          lastMsg.isThinkingExpanded = false;
        }
        newMessages[newMessages.length - 1] = lastMsg;
        return newMessages;
      });
    } catch (error) {
      console.error('[AIChatPanel] Error while generating the design:', error)
      setMessages((prev) => {
        const newMessages = [...prev];
        const lastMsg = { ...newMessages[newMessages.length - 1] };
        if (lastMsg && lastMsg.role === 'assistant') {
          lastMsg.content = `Sorry, there was an error generating the design: ${error instanceof Error ? error.message : 'Unknown error'
            }`;
          lastMsg.isThinkingExpanded = false;
        }
        newMessages[newMessages.length - 1] = lastMsg;
        return newMessages;
      });
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async () => {
    await submitPrompt(input)
  }

  const handleQuickAction = (action: string) => {
    setInput(action)
    void submitPrompt(action)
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
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : ''}`}>
            <div
              className={`px-4 py-3 rounded-2xl text-sm shadow-sm max-w-[90%] ${msg.role === 'user'
                  ? 'bg-brand-dark text-brand-light rounded-tr-sm'
                  : 'bg-brand-subtle text-brand-dark rounded-tl-sm border border-brand-mid/10'
                }`}
            >
              {msg.reasoning && (
                <div className="mb-3">
                  <button
                    onClick={() => {
                      setMessages(prev => {
                        const n = [...prev];
                        n[idx] = { ...n[idx], isThinkingExpanded: !n[idx].isThinkingExpanded };
                        return n;
                      })
                    }}
                    className="flex items-center gap-1.5 font-medium text-brand-orange/80 hover:text-brand-orange transition-colors text-[13px] outline-none"
                  >
                    <BrainCircuit className="h-3.5 w-3.5" />
                    <span>Thinking Process</span>
                    <Wand2 className={`h-3 w-3 ml-1 transition-transform ${msg.isThinkingExpanded ? 'rotate-180 opacity-50' : 'opacity-100'}`} />
                  </button>
                  {msg.isThinkingExpanded && (
                    <div className="text-brand-mid italic mt-2 pb-3 border-b border-brand-mid/10 text-[13px] leading-relaxed max-h-[300px] overflow-y-auto min-w-[200px] scrollbar-hide whitespace-pre-wrap animate-in fade-in slide-in-from-top-2">
                      {msg.reasoning}
                    </div>
                  )}
                </div>
              )}
              {msg.content}
              {!msg.content && msg.role === 'assistant' && isLoading && idx === messages.length - 1 && (
                <div className="flex items-center gap-2 text-brand-mid/80 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-orange" />
                  <span>{msg.reasoning ? 'Building layout...' : 'Thinking...'}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 bg-brand-light border-t border-brand-mid/10 shrink-0">
        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void handleSubmit()
              }
            }}
            placeholder="Describe what you want to design..."
            className="w-full h-24 bg-brand-subtle/50 border border-brand-mid/30 rounded-xl p-3 pr-10 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all placeholder:text-brand-mid resize-none"
            disabled={isLoading}
          />
          <button
            onClick={() => void handleSubmit()}
            disabled={isLoading || !input.trim()}
            className="absolute bottom-3 right-3 w-8 h-8 bg-brand-dark text-brand-light rounded-lg flex items-center justify-center hover:bg-brand-orange transition-colors shadow-sm disabled:opacity-50 disabled:hover:bg-brand-dark"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-2 mt-3 overflow-x-auto pb-1 scrollbar-hide">
          <span
            onClick={() => handleQuickAction('Generate a pricing page with 3 tiers')}
            className="shrink-0 text-[10px] font-medium px-2.5 py-1 bg-brand-subtle border border-brand-mid/20 rounded-full text-brand-mid cursor-pointer hover:text-brand-dark hover:border-brand-mid/40"
          >
            Pricing page
          </span>
          <span
            onClick={() => handleQuickAction('Create a hero section for a creative agency')}
            className="shrink-0 text-[10px] font-medium px-2.5 py-1 bg-brand-subtle border border-brand-mid/20 rounded-full text-brand-mid cursor-pointer hover:text-brand-dark hover:border-brand-mid/40"
          >
            Hero section
          </span>
        </div>
      </div>
    </div>
  )
}
