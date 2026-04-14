import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Eye, MoreHorizontal, Plus, SlidersHorizontal } from 'lucide-react'
import type { DesignNode } from '../../types/design'
import { AccordionSection } from '../shared/AccordionSection'

type BrandThemeKey = 'dark' | 'light' | 'mid' | 'subtle' | 'orange' | 'blue' | 'green'
type BrandTheme = Record<BrandThemeKey, string>

interface RightPanelProps {
  collapsed: boolean
  onToggleCollapsed: () => void
  selectedNode: DesignNode | null
  brandTheme: BrandTheme
  onUpdateBrandColor: (key: BrandThemeKey, hex: string) => void
  onResetBrandTheme: () => void
  onUpdateSelectedNode: (updater: (node: DesignNode) => DesignNode) => void
}

const BRAND_TOKEN_ITEMS: Array<{ key: BrandThemeKey; label: string }> = [
  { key: 'dark', label: 'Dark' },
  { key: 'light', label: 'Light' },
  { key: 'mid', label: 'Mid' },
  { key: 'subtle', label: 'Subtle' },
  { key: 'orange', label: 'Orange' },
  { key: 'blue', label: 'Blue' },
  { key: 'green', label: 'Green' },
]

const BACKGROUND_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Dark', value: 'bg-brand-dark' },
  { label: 'Light', value: 'bg-brand-light' },
  { label: 'Mid', value: 'bg-brand-mid' },
  { label: 'Subtle', value: 'bg-brand-subtle' },
  { label: 'Orange', value: 'bg-brand-orange' },
  { label: 'Blue', value: 'bg-brand-blue' },
  { label: 'Green', value: 'bg-brand-green' },
]

const TEXT_COLOR_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Dark', value: 'text-brand-dark' },
  { label: 'Light', value: 'text-brand-light' },
  { label: 'Mid', value: 'text-brand-mid' },
  { label: 'Subtle', value: 'text-brand-subtle' },
  { label: 'Orange', value: 'text-brand-orange' },
  { label: 'Blue', value: 'text-brand-blue' },
  { label: 'Green', value: 'text-brand-green' },
]

const FONT_FAMILY_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'Sans', value: 'font-sans' },
  { label: 'Serif', value: 'font-serif' },
]

const FONT_SIZE_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'XS', value: 'text-xs' },
  { label: 'SM', value: 'text-sm' },
  { label: 'Base', value: 'text-base' },
  { label: 'LG', value: 'text-lg' },
  { label: 'XL', value: 'text-xl' },
  { label: '2XL', value: 'text-2xl' },
  { label: '3XL', value: 'text-3xl' },
  { label: '4XL', value: 'text-4xl' },
]

const FONT_WEIGHT_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'Normal', value: 'font-normal' },
  { label: 'Medium', value: 'font-medium' },
  { label: 'Semibold', value: 'font-semibold' },
  { label: 'Bold', value: 'font-bold' },
  { label: 'Extrabold', value: 'font-extrabold' },
]

const CUSTOM_OPTION_VALUE = '__custom__'

function getTypeLabel(type: DesignNode['type'] | undefined): string {
  if (!type) {
    return 'None'
  }

  if (type === 'container') return 'Frame'
  if (type === 'text') return 'Text'
  if (type === 'button') return 'Button'
  if (type === 'image') return 'Image'
  return 'Icon'
}

function normalizeClassName(value: string | undefined): string {
  if (!value) {
    return ''
  }

  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
}

function replaceClassToken(className: string, regex: RegExp, nextToken: string): string {
  const removed = className.replace(regex, ' ')
  return normalizeClassName(`${removed} ${nextToken}`.trim())
}

function matchClassToken(className: string, regex: RegExp): string {
  const match = className.match(regex)
  return match?.[0] || ''
}

function normalizeHexInput(value: string): string {
  const input = value.trim()
  const sixDigit = /^#?([a-fA-F0-9]{6})$/
  const threeDigit = /^#?([a-fA-F0-9]{3})$/

  const sixMatch = input.match(sixDigit)
  if (sixMatch) {
    return `#${sixMatch[1].toLowerCase()}`
  }

  const threeMatch = input.match(threeDigit)
  if (threeMatch) {
    const [r, g, b] = threeMatch[1].split('')
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }

  return ''
}

export function RightPanel({
  collapsed,
  onToggleCollapsed,
  selectedNode,
  brandTheme,
  onUpdateBrandColor,
  onResetBrandTheme,
  onUpdateSelectedNode,
}: RightPanelProps) {
  const [activeTab, setActiveTab] = useState('design')
  const [tokenDrafts, setTokenDrafts] = useState<BrandTheme>(brandTheme)

  useEffect(() => {
    setTokenDrafts(brandTheme)
  }, [brandTheme])

  const selectedClassName = selectedNode?.className || ''
  const childrenCount = Array.isArray(selectedNode?.children) ? selectedNode.children.length : 0

  const backgroundToken = useMemo(
    () => matchClassToken(selectedClassName, /\bbg-brand-(dark|light|mid|subtle|orange|blue|green)(?:\/(?:5|10|20|30|40|50|60|70|80|90))?\b/),
    [selectedClassName]
  )
  const textColorToken = useMemo(
    () => matchClassToken(selectedClassName, /\btext-brand-(dark|light|mid|subtle|orange|blue|green)\b/),
    [selectedClassName]
  )
  const fontFamilyToken = useMemo(
    () => matchClassToken(selectedClassName, /\bfont-(sans|serif)\b/),
    [selectedClassName]
  )
  const fontSizeToken = useMemo(
    () => matchClassToken(selectedClassName, /\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl)\b/),
    [selectedClassName]
  )
  const fontWeightToken = useMemo(
    () => matchClassToken(selectedClassName, /\bfont-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\b/),
    [selectedClassName]
  )

  const nodeSupportsTypography = selectedNode?.type === 'text' || selectedNode?.type === 'button'

  const updateSelectedNode = (updater: (node: DesignNode) => DesignNode) => {
    if (!selectedNode) {
      return
    }

    onUpdateSelectedNode(updater)
  }

  const updateSelectedField = (patch: Partial<DesignNode>) => {
    updateSelectedNode((node) => ({
      ...node,
      ...patch,
    }))
  }

  const applyClassControl = (regex: RegExp, nextToken: string) => {
    updateSelectedNode((node) => ({
      ...node,
      className: replaceClassToken(node.className || '', regex, nextToken),
    }))
  }

  const resolveSelectValue = (options: Array<{ value: string }>, token: string): string => {
    if (!token) {
      return ''
    }
    return options.some((option) => option.value === token) ? token : CUSTOM_OPTION_VALUE
  }

  return (
    <aside className={`bg-brand-light border-l border-brand-mid/20 flex flex-col z-20 shrink-0 shadow-[-4px_0_24px_rgba(20,20,19,0.03)] relative transition-[width] duration-200 ${collapsed ? 'w-16' : 'w-[320px]'}`}>
      <div className={`h-14 flex items-center border-b border-brand-mid/10 ${collapsed ? 'px-2 justify-center' : 'px-2'}`}>
        {!collapsed ? (
          <div className="flex p-2 w-full">
            <button
              onClick={() => setActiveTab('design')}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'design'
                  ? 'bg-brand-subtle text-brand-dark shadow-sm'
                  : 'text-brand-mid hover:text-brand-dark'
              }`}
            >
              Design
            </button>
            <button
              onClick={() => setActiveTab('prototype')}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'prototype'
                  ? 'bg-brand-subtle text-brand-dark shadow-sm'
                  : 'text-brand-mid hover:text-brand-dark'
              }`}
            >
              Prototype
            </button>
          </div>
        ) : (
          <SlidersHorizontal className="h-4 w-4 text-brand-mid" />
        )}

        <button
          onClick={onToggleCollapsed}
          className="absolute top-4 right-2 text-brand-mid hover:text-brand-dark transition-colors"
        >
          {collapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed ? (
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'design' && (
            <div className="divide-y divide-brand-mid/10">
              <AccordionSection title="Design Tokens" actionIcon={<MoreHorizontal className="h-4 w-4 text-brand-mid" />}>
                <div className="space-y-2">
                  {BRAND_TOKEN_ITEMS.map(({ key, label }) => (
                    <div key={key} className="grid grid-cols-[72px_56px_1fr] items-center gap-2">
                      <span className="text-xs text-brand-mid">{label}</span>
                      <input
                        type="color"
                        value={brandTheme[key]}
                        onChange={(event) => {
                          const hex = event.target.value
                          setTokenDrafts((prev) => ({ ...prev, [key]: hex }))
                          onUpdateBrandColor(key, hex)
                        }}
                        className="h-8 w-full rounded border border-brand-mid/30 bg-brand-light cursor-pointer"
                      />
                      <input
                        type="text"
                        value={tokenDrafts[key]}
                        onChange={(event) => {
                          const value = event.target.value
                          setTokenDrafts((prev) => ({ ...prev, [key]: value }))
                        }}
                        onBlur={(event) => {
                          const normalized = normalizeHexInput(event.target.value)
                          if (normalized) {
                            onUpdateBrandColor(key, normalized)
                          } else {
                            setTokenDrafts((prev) => ({ ...prev, [key]: brandTheme[key] }))
                          }
                        }}
                        className="h-8 bg-brand-subtle/40 border border-brand-mid/30 rounded-md px-2 text-xs font-mono focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                      />
                    </div>
                  ))}
                </div>
                <button
                  onClick={onResetBrandTheme}
                  className="mt-3 w-full py-1.5 bg-brand-subtle border border-brand-mid/20 rounded-md text-xs font-medium hover:bg-brand-mid/10 transition-colors"
                >
                  Reset Brand Tokens
                </button>
              </AccordionSection>

              <AccordionSection title="Selection" actionIcon={<MoreHorizontal className="h-4 w-4 text-brand-mid" />}>
                {selectedNode ? (
                  <div className="space-y-3">
                    <div className="grid gap-2">
                      <label className="text-[11px] uppercase tracking-wider text-brand-mid">Layer Name</label>
                      <input
                        type="text"
                        value={selectedNode.name || ''}
                        onChange={(event) => updateSelectedField({ name: event.target.value })}
                        className="h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-md border border-brand-mid/20 bg-brand-light px-2 py-1.5">
                        <span className="text-brand-mid block mb-0.5">Type</span>
                        <span className="text-brand-dark font-medium">{getTypeLabel(selectedNode.type)}</span>
                      </div>
                      <div className="rounded-md border border-brand-mid/20 bg-brand-light px-2 py-1.5">
                        <span className="text-brand-mid block mb-0.5">Children</span>
                        <span className="text-brand-dark font-medium">{childrenCount}</span>
                      </div>
                    </div>
                    <div className="text-[11px] text-brand-mid">
                      <span className="uppercase tracking-wider">Node ID</span>
                      <div className="mt-1 rounded-md bg-brand-subtle/70 border border-brand-mid/20 px-2 py-1.5 text-brand-dark font-mono text-[11px] break-all">
                        {selectedNode.id || '(No id)'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-brand-mid">
                    Select a layer on the canvas or in the layers panel.
                  </div>
                )}
              </AccordionSection>

              <AccordionSection title="Node Content" actionIcon={<Plus className="h-4 w-4" />}>
                {selectedNode ? (
                  <div className="space-y-3 text-sm">
                    {(selectedNode.type === 'text' || selectedNode.type === 'button') && (
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-brand-mid mb-1">Text / Label</div>
                        <textarea
                          value={selectedNode.content || ''}
                          onChange={(event) => updateSelectedField({ content: event.target.value })}
                          className="w-full min-h-20 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                        />
                      </div>
                    )}

                    {selectedNode.type === 'image' && (
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-brand-mid mb-1">Image Source</div>
                        <input
                          type="text"
                          value={selectedNode.src || ''}
                          onChange={(event) => updateSelectedField({ src: event.target.value })}
                          className="w-full h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs font-mono focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                        />
                      </div>
                    )}

                    {selectedNode.type === 'icon' && (
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-brand-mid mb-1">Icon Name</div>
                        <input
                          type="text"
                          value={selectedNode.iconName || ''}
                          onChange={(event) => updateSelectedField({ iconName: event.target.value })}
                          className="w-full h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-sm text-brand-mid">
                    Select a node to edit its content.
                  </div>
                )}
              </AccordionSection>

              <AccordionSection title="Quick Styles" actionIcon={<Plus className="h-4 w-4" />}>
                {selectedNode ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-brand-mid">Background</label>
                      <select
                        value={resolveSelectValue(BACKGROUND_OPTIONS, backgroundToken)}
                        onChange={(event) => {
                          const value = event.target.value
                          if (value === CUSTOM_OPTION_VALUE) {
                            return
                          }
                          applyClassControl(/\bbg-brand-(dark|light|mid|subtle|orange|blue|green)(?:\/(?:5|10|20|30|40|50|60|70|80|90))?\b/g, value)
                        }}
                        className="h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                      >
                        {BACKGROUND_OPTIONS.map((option) => (
                          <option key={option.label} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                        <option value={CUSTOM_OPTION_VALUE}>Custom</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-brand-mid">Text Color</label>
                      <select
                        value={resolveSelectValue(TEXT_COLOR_OPTIONS, textColorToken)}
                        onChange={(event) => {
                          const value = event.target.value
                          if (value === CUSTOM_OPTION_VALUE) {
                            return
                          }
                          applyClassControl(/\btext-brand-(dark|light|mid|subtle|orange|blue|green)\b/g, value)
                        }}
                        className="h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                      >
                        {TEXT_COLOR_OPTIONS.map((option) => (
                          <option key={option.label} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                        <option value={CUSTOM_OPTION_VALUE}>Custom</option>
                      </select>
                    </div>

                    {nodeSupportsTypography && (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-brand-mid">Font Family</label>
                          <select
                            value={resolveSelectValue(FONT_FAMILY_OPTIONS, fontFamilyToken)}
                            onChange={(event) => {
                              const value = event.target.value
                              if (value === CUSTOM_OPTION_VALUE) {
                                return
                              }
                              applyClassControl(/\bfont-(sans|serif)\b/g, value)
                            }}
                            className="h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                          >
                            {FONT_FAMILY_OPTIONS.map((option) => (
                              <option key={option.label} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                            <option value={CUSTOM_OPTION_VALUE}>Custom</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-brand-mid">Font Size</label>
                          <select
                            value={resolveSelectValue(FONT_SIZE_OPTIONS, fontSizeToken)}
                            onChange={(event) => {
                              const value = event.target.value
                              if (value === CUSTOM_OPTION_VALUE) {
                                return
                              }
                              applyClassControl(/\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl)\b/g, value)
                            }}
                            className="h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                          >
                            {FONT_SIZE_OPTIONS.map((option) => (
                              <option key={option.label} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                            <option value={CUSTOM_OPTION_VALUE}>Custom</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-brand-mid">Font Weight</label>
                          <select
                            value={resolveSelectValue(FONT_WEIGHT_OPTIONS, fontWeightToken)}
                            onChange={(event) => {
                              const value = event.target.value
                              if (value === CUSTOM_OPTION_VALUE) {
                                return
                              }
                              applyClassControl(/\bfont-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\b/g, value)
                            }}
                            className="h-8 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 text-xs focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                          >
                            {FONT_WEIGHT_OPTIONS.map((option) => (
                              <option key={option.label} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                            <option value={CUSTOM_OPTION_VALUE}>Custom</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="text-sm text-brand-mid">Select a node to use quick style controls.</div>
                )}
              </AccordionSection>

              <AccordionSection title="ClassName Editor" actionIcon={<Eye className="h-4 w-4 text-brand-mid" />}>
                {selectedNode ? (
                  <textarea
                    value={selectedClassName}
                    onChange={(event) => updateSelectedField({ className: event.target.value })}
                    className="w-full min-h-28 bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange"
                  />
                ) : (
                  <div className="text-sm text-brand-mid">Select a node to edit className.</div>
                )}
              </AccordionSection>

              <AccordionSection title="Export" actionIcon={<Plus className="h-4 w-4" />}>
                <button className="w-full py-2 bg-brand-subtle border border-brand-mid/20 rounded-md text-sm font-medium hover:bg-brand-mid/10 transition-colors">
                  Export Selected Layer
                </button>
              </AccordionSection>
            </div>
          )}

          {activeTab === 'prototype' && (
            <div className="p-5 text-sm text-brand-mid font-serif italic">
              Prototype interactions for the selected layer will appear here.
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center py-4 gap-3">
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <MoreHorizontal className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  )
}
