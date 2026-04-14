import React from 'react'
import type { DesignNode } from '../../types/design'
import * as LucideIcons from 'lucide-react'

interface DesignRendererProps {
  node: DesignNode | null
}

export function DesignRenderer({ node }: DesignRendererProps) {
  if (!node) return null

  const { type, className, content, src, iconName, children } = node

  // Render text nodes
  if (type === 'text') {
    return <span className={className}>{content}</span>
  }

  // Render buttons
  if (type === 'button') {
    return (
      <button className={className}>
        {content && <span>{content}</span>}
        {children && Array.isArray(children) && children.map((child, idx) => (
          <DesignRenderer key={idx} node={child} />
        ))}
      </button>
    )
  }

  // Render images
  if (type === 'image') {
    if (src) {
      return <img src={src} alt="Generated UI" className={className} />
    }
    // Placeholder image block
    return (
      <div className={`bg-brand-mid/20 flex flex-col items-center justify-center ${className}`}>
        <LucideIcons.Image className="w-8 h-8 text-brand-mid mb-2" />
        <span className="text-xs text-brand-mid font-medium uppercase tracking-widest">Image Placeholder</span>
      </div>
    )
  }

  // Render icons (Dynamic icon resolution from lucide-react)
  if (type === 'icon' && iconName) {
    // @ts-ignore
    const IconComponent = LucideIcons[iconName] as React.ElementType
    if (IconComponent) {
      return <IconComponent className={className} />
    }
    return <LucideIcons.HelpCircle className={className} />
  }

  // Default to 'container' (div)
  return (
    <div className={className}>
      {children && Array.isArray(children) && children.map((child, idx) => (
        <DesignRenderer key={idx} node={child} />
      ))}
    </div>
  )
}