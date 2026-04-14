import React from 'react'
import type { DesignNode } from '../../types/design'
import * as LucideIcons from 'lucide-react'

interface DesignRendererProps {
  node: DesignNode | null
  selectedNodeId?: string | null
  onSelectNode?: (payload: { nodeId: string; x: number; y: number }) => void
}

function mergeClasses(...values: Array<string | undefined>): string {
  return values.filter(Boolean).join(' ').trim()
}

export function DesignRenderer({ node, selectedNodeId, onSelectNode }: DesignRendererProps) {
  if (!node) return null

  const iconMap =
    LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>

  const { type, className, content, src, iconName, children } = node
  const nodeId = node.id
  const isSelected = Boolean(nodeId && selectedNodeId === nodeId)
  const hasExplicitImageSizing = /\b(?:h-(?!full\b)[^\s]+|min-h-[^\s]+|max-h-[^\s]+|aspect-[^\s]+)\b/.test(
    className || ''
  )

  const selectableClass = isSelected
    ? 'ring-2 ring-brand-orange ring-offset-2 ring-offset-brand-light shadow-[0_0_0_1px_rgba(217,119,87,0.35)]'
    : 'hover:ring-1 hover:ring-brand-orange/50'
  const interactiveClass = 'transition-all duration-150 cursor-pointer'

  const mergedImageFrameClass = mergeClasses(
    'relative isolate overflow-hidden rounded-2xl bg-brand-subtle/30 shadow-md w-full',
    interactiveClass,
    selectableClass,
    className || ''
  )

  const handleSelect = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation()
    if (nodeId && onSelectNode) {
      const rect = event.currentTarget.getBoundingClientRect()
      onSelectNode({
        nodeId,
        x: rect.right + 12,
        y: rect.top + 6,
      })
    }
  }

  if (type === 'text') {
    return (
      <span
        className={mergeClasses('inline-block', interactiveClass, selectableClass, className)}
        onClick={handleSelect}
      >
        {content}
      </span>
    )
  }

  if (type === 'button') {
    return (
      <button
        type="button"
        className={mergeClasses(interactiveClass, selectableClass, className)}
        onClick={handleSelect}
      >
        {content && <span>{content}</span>}
        {children && Array.isArray(children) && children.map((child, idx) => (
          <DesignRenderer
            key={child.id || idx}
            node={child}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
          />
        ))}
      </button>
    )
  }

  if (type === 'image') {
    if (src) {
      return (
        <div
          className={mergedImageFrameClass}
          style={hasExplicitImageSizing ? undefined : { minHeight: '14rem' }}
          onClick={handleSelect}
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
            <DesignRenderer
              key={child.id || idx}
              node={child}
              selectedNodeId={selectedNodeId}
              onSelectNode={onSelectNode}
            />
          ))}
        </div>
      )
    }

    return (
      <div
        className={mergeClasses(
          mergedImageFrameClass,
          'bg-brand-mid/20 flex flex-col items-center justify-center'
        )}
        style={hasExplicitImageSizing ? undefined : { minHeight: '14rem' }}
        onClick={handleSelect}
      >
        <LucideIcons.Image className="w-8 h-8 text-brand-mid mb-2" />
        <span className="text-xs text-brand-mid font-medium uppercase tracking-widest">
          Image Placeholder
        </span>
      </div>
    )
  }

  if (type === 'icon' && iconName) {
    const IconComponent = iconMap[iconName]
    if (IconComponent) {
      return (
        <span
          className={mergeClasses('inline-flex', interactiveClass, selectableClass)}
          onClick={handleSelect}
        >
          <IconComponent className={className} />
        </span>
      )
    }

    return (
      <span
        className={mergeClasses('inline-flex', interactiveClass, selectableClass)}
        onClick={handleSelect}
      >
        <LucideIcons.HelpCircle className={className} />
      </span>
    )
  }

  return (
    <div
      className={mergeClasses('relative', interactiveClass, selectableClass, className)}
      onClick={handleSelect}
    >
      {children && Array.isArray(children) && children.map((child, idx) => (
        <DesignRenderer
          key={child.id || idx}
          node={child}
          selectedNodeId={selectedNodeId}
          onSelectNode={onSelectNode}
        />
      ))}
    </div>
  )
}
