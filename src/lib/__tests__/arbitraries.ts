/**
 * Test generators (arbitraries) for property-based testing with fast-check
 * 
 * These generators create random but valid instances of design types for testing.
 * They ensure generated data respects structural constraints like depth limits,
 * container/leaf node rules, and required fields.
 * 
 * **Validates: Requirements - Testing Strategy**
 */

import fc from 'fast-check'
import { DesignNode } from '@/types/design'
import { DesignSection, SectionType } from '@/types/section'

/**
 * Generator for valid SectionType values
 */
export function arbitrarySectionType(): fc.Arbitrary<SectionType> {
  return fc.oneof(
    fc.constant('header' as const),
    fc.constant('hero' as const),
    fc.constant('primary-content' as const),
    fc.constant('secondary-content' as const),
    fc.constant('footer' as const)
  )
}

/**
 * Generator for valid DesignNode structures with depth control
 * 
 * Rules:
 * - Maximum depth of 6 levels (depth 0-6)
 * - At max depth (6), only leaf nodes are generated
 * - Container nodes must have at least 1 child
 * - Leaf nodes (text, button, image, icon) cannot have children
 * 
 * @param depth Current depth in the tree (0 = root level)
 */
export function arbitraryDesignNode(depth: number = 0): fc.Arbitrary<DesignNode> {
  // At max depth, only generate leaf nodes
  if (depth >= 6) {
    return fc.oneof(
      // Text node
      fc.record({
        id: fc.option(fc.uuid(), { nil: undefined }),
        name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
        type: fc.constant('text' as const),
        className: fc.option(fc.string(), { nil: undefined }),
        content: fc.string({ minLength: 1, maxLength: 100 })
      }),
      // Button node
      fc.record({
        id: fc.option(fc.uuid(), { nil: undefined }),
        name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
        type: fc.constant('button' as const),
        className: fc.option(fc.string(), { nil: undefined }),
        content: fc.string({ minLength: 1, maxLength: 50 })
      }),
      // Image node
      fc.record({
        id: fc.option(fc.uuid(), { nil: undefined }),
        name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
        type: fc.constant('image' as const),
        className: fc.option(fc.string(), { nil: undefined }),
        src: fc.webUrl()
      }),
      // Icon node
      fc.record({
        id: fc.option(fc.uuid(), { nil: undefined }),
        name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
        type: fc.constant('icon' as const),
        className: fc.option(fc.string(), { nil: undefined }),
        iconName: fc.string({ minLength: 1, maxLength: 20 })
      })
    )
  }

  // Below max depth, can generate either containers or leaf nodes
  return fc.oneof(
    // Container with children (must have at least 1 child)
    fc.record({
      id: fc.option(fc.uuid(), { nil: undefined }),
      name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
      type: fc.constant('container' as const),
      className: fc.option(fc.string(), { nil: undefined }),
      children: fc.array(arbitraryDesignNode(depth + 1), { minLength: 1, maxLength: 4 })
    }),
    // Text node
    fc.record({
      id: fc.option(fc.uuid(), { nil: undefined }),
      name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
      type: fc.constant('text' as const),
      className: fc.option(fc.string(), { nil: undefined }),
      content: fc.string({ minLength: 1, maxLength: 100 })
    }),
    // Button node
    fc.record({
      id: fc.option(fc.uuid(), { nil: undefined }),
      name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
      type: fc.constant('button' as const),
      className: fc.option(fc.string(), { nil: undefined }),
      content: fc.string({ minLength: 1, maxLength: 50 })
    }),
    // Image node
    fc.record({
      id: fc.option(fc.uuid(), { nil: undefined }),
      name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
      type: fc.constant('image' as const),
      className: fc.option(fc.string(), { nil: undefined }),
      src: fc.webUrl()
    }),
    // Icon node
    fc.record({
      id: fc.option(fc.uuid(), { nil: undefined }),
      name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
      type: fc.constant('icon' as const),
      className: fc.option(fc.string(), { nil: undefined }),
      iconName: fc.string({ minLength: 1, maxLength: 20 })
    })
  )
}

/**
 * Generator for valid DesignSection structures
 * 
 * Ensures:
 * - All required fields are present (sectionId, sectionType, sectionName, rootNode, metadata)
 * - rootNode is always a container type
 * - metadata contains required fields (generatedAt, version)
 * - Optional metadata fields (dependencies, compositionRules) are sometimes included
 */
export function arbitraryDesignSection(): fc.Arbitrary<DesignSection> {
  return fc.record({
    sectionId: fc.uuid(),
    sectionType: arbitrarySectionType(),
    sectionName: fc.string({ minLength: 1, maxLength: 50 }),
    // rootNode must be a container with children
    rootNode: fc.record({
      id: fc.option(fc.uuid(), { nil: undefined }),
      name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
      type: fc.constant('container' as const),
      className: fc.option(fc.string(), { nil: undefined }),
      children: fc.array(arbitraryDesignNode(1), { minLength: 1, maxLength: 5 })
    }),
    metadata: fc.record({
      generatedAt: fc.integer({ min: 0, max: Date.now() }),
      version: fc.integer({ min: 1, max: 100 }),
      dependencies: fc.option(
        fc.array(arbitrarySectionType(), { minLength: 0, maxLength: 3 }),
        { nil: undefined }
      ),
      compositionRules: fc.option(
        fc.record({
          spacing: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: undefined }),
          background: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: undefined }),
          transition: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: undefined })
        }),
        { nil: undefined }
      )
    })
  })
}
