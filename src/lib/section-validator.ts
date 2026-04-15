import { DesignSection, ValidationResult, ValidationError } from '@/types/section'
import { DesignNode } from '@/types/design'

/**
 * Valid node types for design sections
 */
const VALID_NODE_TYPES = ['container', 'text', 'button', 'image', 'icon'] as const

/**
 * Validates a design section against schema requirements
 * 
 * Checks:
 * - Required fields: sectionId, sectionType, sectionName, rootNode, metadata
 * - rootNode is a container type
 * - metadata contains generatedAt and version
 * - node types within section are valid
 * - nesting depth is between 2 and 8 levels
 * 
 * @param section - The design section to validate
 * @returns ValidationResult with valid flag and any errors found
 */
export function validateSection(section: DesignSection): ValidationResult {
  const errors: ValidationError[] = []

  // Validate required top-level fields
  if (!section.sectionId) {
    errors.push({
      path: 'sectionId',
      message: 'Missing required field: sectionId',
      severity: 'error'
    })
  }

  if (!section.sectionType) {
    errors.push({
      path: 'sectionType',
      message: 'Missing required field: sectionType',
      severity: 'error'
    })
  }

  if (!section.sectionName) {
    errors.push({
      path: 'sectionName',
      message: 'Missing required field: sectionName',
      severity: 'error'
    })
  }

  if (!section.rootNode) {
    errors.push({
      path: 'rootNode',
      message: 'Missing required field: rootNode',
      severity: 'error'
    })
    // Cannot continue validation without rootNode
    return { valid: false, errors }
  }

  if (!section.metadata) {
    errors.push({
      path: 'metadata',
      message: 'Missing required field: metadata',
      severity: 'error'
    })
  } else {
    // Validate metadata fields
    if (typeof section.metadata.generatedAt !== 'number') {
      errors.push({
        path: 'metadata.generatedAt',
        message: 'Missing or invalid required field: metadata.generatedAt (must be a number)',
        severity: 'error'
      })
    }

    if (typeof section.metadata.version !== 'number') {
      errors.push({
        path: 'metadata.version',
        message: 'Missing or invalid required field: metadata.version (must be a number)',
        severity: 'error'
      })
    }
  }

  // Validate rootNode is a container type
  if (section.rootNode.type !== 'container') {
    errors.push({
      path: 'rootNode.type',
      message: `Root node must be of type 'container', got '${section.rootNode.type}'`,
      severity: 'error'
    })
  }

  // Validate node types within the section tree
  validateNodeTypes(section.rootNode, 'rootNode', errors)

  // Validate nesting depth
  const depth = calculateNestingDepth(section.rootNode)
  if (depth < 2) {
    errors.push({
      path: 'rootNode',
      message: `Section must have at least 2 levels of nesting, found ${depth}`,
      severity: 'error'
    })
  }
  if (depth > 8) {
    errors.push({
      path: 'rootNode',
      message: `Section must not exceed 8 levels of nesting, found ${depth}`,
      severity: 'error'
    })
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Recursively validates that all nodes in the tree have valid types
 * 
 * @param node - The node to validate
 * @param path - Current path in the tree for error reporting
 * @param errors - Array to accumulate validation errors
 */
function validateNodeTypes(
  node: DesignNode,
  path: string,
  errors: ValidationError[]
): void {
  // Check if node type is valid
  if (!VALID_NODE_TYPES.includes(node.type as any)) {
    errors.push({
      path: `${path}.type`,
      message: `Invalid node type '${node.type}'. Must be one of: ${VALID_NODE_TYPES.join(', ')}`,
      severity: 'error'
    })
  }

  // Recursively validate children
  if (node.children && Array.isArray(node.children)) {
    node.children.forEach((child, index) => {
      validateNodeTypes(child, `${path}.children[${index}]`, errors)
    })
  }
}

/**
 * Calculates the maximum nesting depth of a design node tree
 * 
 * @param node - The root node to measure depth from
 * @returns The maximum depth (1 for a leaf node, 2+ for nodes with children)
 */
function calculateNestingDepth(node: DesignNode): number {
  if (!node.children || node.children.length === 0) {
    return 1
  }

  const childDepths = node.children.map(child => calculateNestingDepth(child))
  return 1 + Math.max(...childDepths)
}
