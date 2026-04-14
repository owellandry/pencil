import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Component,
  Frame,
  Image as ImageIcon,
  Plus,
  Search,
  Type,
} from 'lucide-react'
import type { DesignNode } from '../../types/design'
import { LayerItem } from '../shared/LayerItem'

interface LeftPanelProps {
  collapsed: boolean
  onToggleCollapsed: () => void
  currentDesign: DesignNode | null
  selectedNodeId: string | null
  onSelectNode: (nodeId: string) => void
}

interface LayerRow {
  id: string
  name: string
  nodeType: DesignNode['type']
  depth: number
  hasChildren: boolean
}

const NODE_TYPE_BADGE: Record<DesignNode['type'], string> = {
  container: 'Frame',
  text: 'Text',
  button: 'Button',
  image: 'Image',
  icon: 'Icon',
}

function getLayerIcon(type: DesignNode['type']) {
  switch (type) {
    case 'text':
      return <Type />
    case 'image':
      return <ImageIcon />
    case 'button':
    case 'icon':
      return <Component />
    case 'container':
    default:
      return <Frame />
  }
}

function buildLayerRows(
  node: DesignNode,
  depth: number,
  collapsedIds: Set<string>,
  query: string
): { rows: LayerRow[]; hasMatch: boolean } {
  const nodeId = node.id ?? `${node.type}-${depth}`
  const nodeName = node.name ?? `${NODE_TYPE_BADGE[node.type]}`
  const children = Array.isArray(node.children) ? node.children : []
  const normalizedQuery = query.trim().toLowerCase()
  const selfMatches =
    normalizedQuery.length === 0 ||
    nodeName.toLowerCase().includes(normalizedQuery) ||
    nodeId.toLowerCase().includes(normalizedQuery) ||
    node.type.toLowerCase().includes(normalizedQuery)

  const childResults = children.map((child) =>
    buildLayerRows(child, depth + 1, collapsedIds, query)
  )

  const childHasMatch = childResults.some((result) => result.hasMatch)
  const includeNode = normalizedQuery.length === 0 ? true : selfMatches || childHasMatch
  const forceOpenForSearch = normalizedQuery.length > 0 && childHasMatch
  const isOpen = forceOpenForSearch || !collapsedIds.has(nodeId)

  if (!includeNode) {
    return { rows: [], hasMatch: false }
  }

  const rows: LayerRow[] = [
    {
      id: nodeId,
      name: nodeName,
      nodeType: node.type,
      depth,
      hasChildren: children.length > 0,
    },
  ]

  if (children.length > 0 && isOpen) {
    childResults.forEach((result) => rows.push(...result.rows))
  }

  return { rows, hasMatch: includeNode }
}

export function LeftPanel({
  collapsed,
  onToggleCollapsed,
  currentDesign,
  selectedNodeId,
  onSelectNode,
}: LeftPanelProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set())

  const layerRows = useMemo(() => {
    if (!currentDesign) {
      return []
    }

    return buildLayerRows(currentDesign, 0, collapsedIds, searchQuery).rows
  }, [currentDesign, collapsedIds, searchQuery])

  const handleToggleRow = (id: string, hasChildren: boolean) => {
    if (!hasChildren || searchQuery.trim()) {
      return
    }

    setCollapsedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  return (
    <aside
      className={`bg-brand-light border-r border-brand-mid/20 flex flex-col z-10 shrink-0 shadow-[4px_0_24px_rgba(20,20,19,0.03)] relative transition-[width] duration-200 ${collapsed ? 'w-16' : 'w-72'}`}
    >
      <div
        className={`h-14 flex items-center border-b border-brand-mid/20 ${collapsed ? 'px-2 justify-center' : 'px-5'}`}
      >
        {!collapsed && <h2 className="font-serif text-lg font-medium tracking-tight">Layers</h2>}
        {!collapsed && (
          <button className="ml-auto text-brand-mid hover:text-brand-dark transition-colors">
            <Plus className="h-4 w-4" />
          </button>
        )}
        <button
          onClick={onToggleCollapsed}
          className={`${collapsed ? '' : 'ml-2'} text-brand-mid hover:text-brand-dark transition-colors`}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-4 border-b border-brand-mid/10 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-brand-mid" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search layers..."
              className="w-full bg-brand-subtle/50 border border-brand-mid/30 rounded-md pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all placeholder:text-brand-mid"
            />
          </div>
          <div className="text-[11px] text-brand-mid flex items-center justify-between">
            <span>{layerRows.length} visible layers</span>
            {searchQuery.trim() && <span>Filtered</span>}
          </div>
        </div>
      )}

      {!collapsed ? (
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {currentDesign ? (
            layerRows.length > 0 ? (
              layerRows.map((row, index) => (
                <LayerItem
                  key={`${row.id}-${index}`}
                  icon={getLayerIcon(row.nodeType)}
                  name={row.name}
                  depth={row.depth}
                  hasChildren={row.hasChildren}
                  isOpen={!collapsedIds.has(row.id) || Boolean(searchQuery.trim())}
                  onToggle={() => handleToggleRow(row.id, row.hasChildren)}
                  subtitle={row.depth === 0 ? 'Root' : NODE_TYPE_BADGE[row.nodeType]}
                  active={row.id === selectedNodeId}
                  onSelect={() => onSelectNode(row.id)}
                />
              ))
            ) : (
              <div className="px-3 py-4 text-sm text-brand-mid">
                No layers matched your search.
              </div>
            )
          ) : (
            <div className="px-3 py-4 text-sm text-brand-mid">
              Generate a design with AI to populate layers here.
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center py-4 gap-3">
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Frame className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Type className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <ImageIcon className="h-4 w-4" />
          </button>
          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-brand-mid hover:bg-brand-subtle hover:text-brand-dark transition-colors">
            <Search className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  )
}
