import { DesignSection, ComposedDesign, SectionType } from '@/types/section'
import { DesignNode } from '@/types/design'

/**
 * Options for composing sections into a complete design
 */
export interface ComposerOptions {
  /** Sections to compose */
  sections: DesignSection[]
  /** Allow missing sections (graceful degradation) */
  allowMissingSections?: boolean
  /** Generate placeholder sections for missing ones */
  generatePlaceholders?: boolean
}

/**
 * Canonical section order for composition
 */
const SECTION_ORDER: SectionType[] = [
  'header',
  'hero',
  'primary-content',
  'secondary-content',
  'footer'
]

/**
 * Compose multiple sections into a complete design
 * 
 * Process:
 * 1. Sort sections in canonical order
 * 2. Resolve ID conflicts between sections
 * 3. Apply composition rules (spacing, backgrounds)
 * 4. Create root container with all section roots as children
 * 
 * @param options - Composition options
 * @returns Complete composed design
 */
export function compose(options: ComposerOptions): ComposedDesign {
  const { sections, allowMissingSections = true, generatePlaceholders = false } = options

  // Sort sections in canonical order
  const sortedSections = sortSections(sections)

  // Resolve ID conflicts (prefix with section type if needed)
  const resolvedSections = resolveIdConflicts(sortedSections)

  // Apply composition rules
  const styledSections = applyCompositionRules(resolvedSections)

  // Build root container
  const rootNode: DesignNode = {
    id: 'root',
    name: 'Page Shell',
    type: 'container',
    className: 'flex flex-col min-h-screen',
    children: styledSections.map(section => section.rootNode)
  }

  return {
    sections: styledSections,
    rootNode,
    composedAt: Date.now()
  }
}

/**
 * Sort sections in canonical order
 */
function sortSections(sections: DesignSection[]): DesignSection[] {
  return [...sections].sort((a, b) => {
    const indexA = SECTION_ORDER.indexOf(a.sectionType)
    const indexB = SECTION_ORDER.indexOf(b.sectionType)
    return indexA - indexB
  })
}

/**
 * Resolve ID conflicts between sections by prefixing with section type
 */
function resolveIdConflicts(sections: DesignSection[]): DesignSection[] {
  const allIds = new Set<string>()
  const duplicateIds = new Set<string>()

  // First pass: identify duplicate IDs
  for (const section of sections) {
    collectIds(section.rootNode, allIds, duplicateIds)
  }

  // Second pass: prefix duplicate IDs with section type
  return sections.map(section => {
    if (duplicateIds.size === 0) return section

    return {
      ...section,
      rootNode: prefixDuplicateIds(section.rootNode, section.sectionType, duplicateIds)
    }
  })
}

/**
 * Collect all IDs from a node tree
 */
function collectIds(node: DesignNode, allIds: Set<string>, duplicateIds: Set<string>): void {
  if (node.id) {
    if (allIds.has(node.id)) {
      duplicateIds.add(node.id)
    } else {
      allIds.add(node.id)
    }
  }

  if (node.children) {
    for (const child of node.children) {
      collectIds(child, allIds, duplicateIds)
    }
  }
}

/**
 * Prefix duplicate IDs with section type
 */
function prefixDuplicateIds(
  node: DesignNode,
  sectionType: SectionType,
  duplicateIds: Set<string>
): DesignNode {
  const newNode = { ...node }

  if (newNode.id && duplicateIds.has(newNode.id)) {
    newNode.id = `${sectionType}-${newNode.id}`
  }

  if (newNode.children) {
    newNode.children = newNode.children.map(child =>
      prefixDuplicateIds(child, sectionType, duplicateIds)
    )
  }

  return newNode
}

/**
 * Apply composition rules to sections (spacing, backgrounds, transitions)
 */
function applyCompositionRules(sections: DesignSection[]): DesignSection[] {
  return sections.map((section, index) => {
    const rules = section.metadata.compositionRules || {}
    const rootNode = { ...section.rootNode }

    // Apply spacing from metadata
    if (rules.spacing) {
      rootNode.className = `${rootNode.className || ''} ${rules.spacing}`.trim()
    }

    // Apply background from metadata
    if (rules.background) {
      rootNode.className = `${rootNode.className || ''} ${rules.background}`.trim()
    }

    // Apply transition from metadata
    if (rules.transition) {
      rootNode.className = `${rootNode.className || ''} ${rules.transition}`.trim()
    }

    return {
      ...section,
      rootNode
    }
  })
}
