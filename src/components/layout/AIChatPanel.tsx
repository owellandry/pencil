import { useState, useRef, useEffect } from 'react'
import { Wand2, Send, Loader2 } from 'lucide-react'
import type { DesignNode } from '../../types/design'
import { generateDesignFromPrompt } from '../../server/openrouter'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

interface AIChatPanelProps {
  onDesignGenerated: (design: DesignNode) => void
}

export function AIChatPanel({ onDesignGenerated }: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I can help you design or modify this layout. What would you like to create today?'
    }
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSubmit = async () => {
    if (!input.trim() || isLoading) return

    const userMessage = input.trim()
    console.log(`[AIChatPanel] 💬 Usuario envió mensaje: "${userMessage}"`);
    
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: userMessage }])
    setIsLoading(true)

    try {
      console.log('[AIChatPanel] ⏳ Llamando a generateDesignFromPrompt...');
      const designJson = await generateDesignFromPrompt(userMessage)
      console.log('[AIChatPanel] ✨ Diseño generado y parseado. Enviando al Canvas...');
      
      onDesignGenerated(designJson)
      
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `I've generated a new design based on: "${userMessage}". It has been added to the canvas.` 
      }])
    } catch (error) {
      console.error('[AIChatPanel] ❌ Error al generar diseño:', error)
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `Sorry, there was an error generating the design: ${error instanceof Error ? error.message : 'Unknown error'}` 
      }])
    } finally {
      console.log('[AIChatPanel] 🛑 Finalizando estado de carga.');
      setIsLoading(false)
    }
  }

  const handleQuickAction = (action: string) => {
    setInput(action)
  }

  // Effect to automatically submit when input changes from a quick action
  useEffect(() => {
    if (input && (input === 'Generate a pricing page with 3 tiers' || input === 'Create a hero section for a creative agency')) {
      handleSubmit()
    }
  }, [input])

  return (
    <div className="w-[340px] md:w-[400px] h-[calc(100vh-32px)] my-4 mr-4 bg-brand-light/95 backdrop-blur-xl border border-brand-mid/20 shadow-[0_8px_32px_rgba(20,20,19,0.08)] rounded-2xl flex flex-col z-30 shrink-0 relative overflow-hidden transition-all duration-500 animate-in slide-in-from-right-8">
      {/* Header */}
      <div className="h-14 border-b border-brand-mid/10 flex items-center px-5 shrink-0 bg-brand-light">
        <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-brand-orange to-brand-blue flex items-center justify-center mr-3">
          <Wand2 className="h-3 w-3 text-brand-light" />
        </div>
        <h3 className="font-serif font-medium text-brand-dark">AI Design Assistant</h3>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : ''}`}>
            <div className={`px-4 py-3 rounded-2xl text-sm shadow-sm max-w-[90%] ${
              msg.role === 'user' 
                ? 'bg-brand-dark text-brand-light rounded-tr-sm' 
                : 'bg-brand-subtle text-brand-dark rounded-tl-sm border border-brand-mid/10'
            }`}>
              {msg.content}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex flex-col gap-1">
            <div className="bg-brand-subtle text-brand-dark px-4 py-3 rounded-2xl rounded-tl-sm text-sm border border-brand-mid/10 shadow-sm max-w-[90%] flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-brand-orange" />
              <span>Generating design...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-brand-light border-t border-brand-mid/10 shrink-0">
        <div className="relative">
          <textarea 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSubmit()
              }
            }}
            placeholder="Describe what you want to design..." 
            className="w-full h-24 bg-brand-subtle/50 border border-brand-mid/30 rounded-xl p-3 pr-10 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all placeholder:text-brand-mid resize-none"
            disabled={isLoading}
          />
          <button 
            onClick={handleSubmit}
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
