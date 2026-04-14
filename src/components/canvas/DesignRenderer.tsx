import React from 'react'
import type { DesignNode } from '../../types/design'
import * as LucideIcons from 'lucide-react'

interface DesignRendererProps {
  node: DesignNode | null
}

export function DesignRenderer({ node }: DesignRendererProps) {
  if (!node) return null

  const iconMap =
    LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>

  const { type, className, content, src, iconName, children } = node
  const hasExplicitImageSizing = /\b(?:h-(?!full\b)[^\s]+|min-h-[^\s]+|max-h-[^\s]+|aspect-[^\s]+)\b/.test(
    className || ''
  )
  const mergedImageFrameClass = [
    'relative isolate overflow-hidden rounded-2xl bg-brand-subtle/30 shadow-md w-full',
    className || '',
  ]
    .join(' ')
    .trim()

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
          <DesignRenderer key={child.id || idx} node={child} />
        ))}
      </button>
    )
  }

  // Render images
  if (type === 'image') {
    if (src) {
      return (
        <div
          className={mergedImageFrameClass}
          style={hasExplicitImageSizing ? undefined : { minHeight: '14rem' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={node.name || 'Generated UI image'}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
          {children && Array.isArray(children) && children.map((child, idx) => (
            <DesignRenderer key={child.id || idx} node={child} />
          ))}
        </div>
      )
    }
    // Placeholder image block
    return (
      <div
        className={`${mergedImageFrameClass} bg-brand-mid/20 flex flex-col items-center justify-center`}
        style={hasExplicitImageSizing ? undefined : { minHeight: '14rem' }}
      >
        <LucideIcons.Image className="w-8 h-8 text-brand-mid mb-2" />
        <span className="text-xs text-brand-mid font-medium uppercase tracking-widest">Image Placeholder</span>
      </div>
    )
  }

  // Render icons (Dynamic icon resolution from lucide-react)
  if (type === 'icon' && iconName) {
    const IconComponent = iconMap[iconName]
    if (IconComponent) {
      return <IconComponent className={className} />
    }
    return <LucideIcons.HelpCircle className={className} />
  }

  // Default to 'container' (div)
  return (
    <div className={className}>
      {children && Array.isArray(children) && children.map((child, idx) => (
        <DesignRenderer key={child.id || idx} node={child} />
      ))}
    </div>
  )
}
