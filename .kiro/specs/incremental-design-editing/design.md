# Design Document: Incremental Design Editing

## Overview

This design document specifies the technical architecture for implementing section-based design generation and editing. The current system generates complete design JSONs in a single pass, which makes targeted edits inefficient as the AI model rewrites the entire design tree. The proposed solution divides designs into logical sections (Header, Hero, Primary Content, Secondary Content, Footer) that are generated and edited independently, then composed into a complete design.

### Key Design Goals

1. **Granular Generation**: Generate each design section as an independent JSON artifact
2. **Targeted Editing**: Enable editing of specific sections without regenerating the entire design
3. **Efficient Composition**: Combine section JSONs into a valid complete design tree
4. **Streaming Progress**: Provide real-time feedback as sections are generated
5. **Version Management**: Track section history for undo/redo capabilities
6. **Backward Compatibility**: Maintain compatibility with existing full-design generation

### Design Principles

- **Separation of Concerns**: Each section is self-contained with clear boundaries
- **Composability**: Sections combine predictably into valid design trees
- **Idempotency**: Regenerating a section produces consistent results
- **Progressive Enhancement**: System degrades gracefully if sections are missing
- **Type Safety**: Leverage TypeScript for compile-time validation

## Architecture

### High-Level Architecture

```mermaid
graph TB
    UI[UI Layer: AIChatPanel] --> API[API Layer: /api/generate-design]
    API --> Composer[Design Composer]
    API --> Generator[Section Generator]
    Generator --> Prompts[Section Prompt Templates]
    Generator --> OpenRouter[OpenRouter API]
    Composer --> Cache[Section Cache]
    Cache --> Storage[Browser Storage]
    Composer --> Validator[Section Validator]
    Validator --> Schema[Section Schema]
    Composer --> Output[Complete Design Tree]
```

### Component Responsibilities

**Section Generator**
- Orchestrates section-by-section generation
- Manages streaming for each section
- Handles section-specific prompts
- Emits progress events

**Design Composer**
- Combines section JSONs into complete design
- Resolves ID conflicts between sections
- Applies inter-section styling rules
- Handles missing/invalid sections

**Section Cache**
- Stores section versions in browser storage
- Maintains version history (last 5 versions)
- Provides retrieval and cleanup operations
- Supports import/export of sections

**Section Validator**
- Validates section JSON against schema
- Checks structural requirements
- Verifies node types and required fields
- Reports specific validation errors

**Section Prompt Manager**
- Maintains templates for each section type
- Injects user context and preferences
- Generates specialized prompts per section
- Ensures consistency across sections

## Components and Interfaces

### Core Type Definitions

```typescript
// Extended from existing DesignNode
export interface DesignNode {
  id?: string
  name?: string
  type: 'container' | 'text' | 'button' | 'image' | 'icon'
  className?: string
  content?: string
  src?: string
  iconName?: string
  children?: DesignNode[]
}

// New: Section-specific types
export type SectionType = 
  | 'header'
  | 'hero'
  | 'primary-content'
  | 'secondary-content'
  | 'footer'

export interface SectionMetadata {
  dependencies?: SectionType[]
  compositionRules?: {
    spacing?: string
    background?: string
    transition?: string
  }
  generatedAt: number
  version: number
}

export interface DesignSection {
  sectionId: string
  sectionType: SectionType
  sectionName: string
  rootNode: DesignNode
  metadata: SectionMetadata
}

export interface ComposedDesign {
  sections: DesignSection[]
  rootNode: DesignNode
  composedAt: number
}

// Section generation progress
export interface SectionProgress {
  sectionType: SectionType
  status: 'pending' | 'generating' | 'complete' | 'error'
  progress?: number
  error?: string
}

// Section cache entry
export interface CachedSection {
  section: DesignSection
  timestamp: number
  version: number
}
```

### Section Generator Interface

```typescript
export interface SectionGeneratorOptions {
  userPrompt: string
  sectionType: SectionType
  existingSection?: DesignSection
  contextSections?: DesignSection[]
  onProgress?: (progress: SectionProgress) => void
  onChunk?: (chunk: { reasoning?: string; content?: string }) => void
  onPreview?: (section: DesignSection) => void
}

export interface SectionGenerator {
  generateSection(options: SectionGeneratorOptions): Promise<DesignSection>
  generateAllSections(userPrompt: string, onProgress?: (progress: SectionProgress[]) => void): Promise<DesignSection[]>
  editSection(sectionId: string, editPrompt: string, onProgress?: (progress: SectionProgress) => void): Promise<DesignSection>
}
```

### Design Composer Interface

```typescript
export interface ComposerOptions {
  sections: DesignSection[]
  allowMissingSections?: boolean
  generatePlaceholders?: boolean
}

export interface DesignComposer {
  compose(options: ComposerOptions): ComposedDesign
  validateSection(section: DesignSection): ValidationResult
  resolveIdConflicts(sections: DesignSection[]): DesignSection[]
  applyCompositionRules(sections: DesignSection[]): DesignSection[]
}

export interface ValidationResult {
  valid: boolean
  errors: ValidationError[]
}

export interface ValidationError {
  path: string
  message: string
  severity: 'error' | 'warning'
}
```

### Section Cache Interface

```typescript
export interface SectionCacheOptions {
  maxVersions?: number
  ttlHours?: number
  storageKey?: string
}

export interface SectionCache {
  store(section: DesignSection): void
  retrieve(sectionId: string, version?: number): DesignSection | null
  getHistory(sectionId: string): CachedSection[]
  revert(sectionId: string, version: number): DesignSection | null
  cleanup(): void
  export(sectionId: string): string
  import(sectionJson: string): DesignSection
  clear(): void
}
```

## Data Models

### Section Schema Definition

Each section type has specific structural requirements:

**Header Section Schema**
```typescript
{
  sectionType: 'header',
  rootNode: {
    type: 'container',
    name: 'Header Section',
    children: [
      {
        type: 'container',
        name: 'Header Bar',
        children: [
          { name: 'Brand Cluster', type: 'container' },
          { name: 'Primary Navigation', type: 'container' },
          { name: 'Header Actions', type: 'container' }
        ]
      }
    ]
  }
}
```

**Hero Section Schema**
```typescript
{
  sectionType: 'hero',
  rootNode: {
    type: 'container',
    name: 'Hero Section',
    children: [
      { name: 'Hero Content', type: 'container' },
      { name: 'Hero Media', type: 'container' }
    ]
  }
}
```

**Content Section Schema** (Primary/Secondary)
```typescript
{
  sectionType: 'primary-content' | 'secondary-content',
  rootNode: {
    type: 'container',
    name: 'Primary Content Section' | 'Secondary Content Section',
    children: [
      // Flexible structure: cards, grids, lists, etc.
    ]
  }
}
```

**Footer Section Schema**
```typescript
{
  sectionType: 'footer',
  rootNode: {
    type: 'container',
    name: 'Footer Section',
    children: [
      { name: 'Footer Columns', type: 'container' },
      { name: 'Footer Legal', type: 'container' }
    ]
  }
}
```

### Section Ordering and Composition Rules

Sections are composed in this fixed order:
1. Header Section (sticky positioning)
2. Hero Section (full viewport height consideration)
3. Primary Content Section (main content area)
4. Secondary Content Section (supporting content)
5. Footer Section (bottom positioning)

**Composition Rules**:
- Root container: `flex flex-col` layout
- Inter-section spacing: `gap-0` (sections manage their own padding)
- ID conflict resolution: Prefix with section type (e.g., `header-nav-link-1`)
- Background transitions: Alternate light/dark sections for visual rhythm

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This feature involves infrastructure orchestration, JSON composition, and UI state management. While some aspects are suitable for property-based testing (parsers, validators, composers), others are better tested with example-based tests (API integration, UI interactions, caching behavior).

### Property-Based Testing Applicability

**Suitable for PBT:**
- Section JSON parsing and serialization (round-trip properties)
- Section validation against schemas
- ID conflict resolution algorithms
- Design composition logic

**Not suitable for PBT:**
- OpenRouter API integration (external service, use mocks/integration tests)
- Browser storage operations (side effects, use example-based tests)
- UI streaming and progress updates (UI behavior, use example-based tests)
- Section cache TTL and cleanup (time-based, use example-based tests)

Given the mixed nature of this feature, I'll perform prework analysis for the testable acceptance criteria:


### Property Reflection

After analyzing all acceptance criteria, I've identified the following properties that are suitable for property-based testing. Let me check for redundancy:

**Identified Properties:**
1. Section generation produces independent sections with correct structure
2. Sections maintain specified order (Header → Hero → Primary → Secondary → Footer)
3. Composition of valid sections produces valid design tree
4. Section lookup finds correct section by ID
5. Recomposition with one changed section preserves other sections
6. Non-edited sections maintain their node IDs across edits
7. Generated sections contain all required fields (sectionId, sectionType, sectionName, rootNode, metadata)
8. rootNode is a valid DesignNode structure
9. Metadata contains required fields
10. Composed root is container with section roots as children
11. Composition preserves section order (reordering if needed)
12. ID conflict resolution makes all IDs unique
13. Composition applies correct inter-section styles
14. Parsing valid JSON strings succeeds
15. Serialization of valid sections produces valid JSON
16. Serialized JSON has 2-space indentation
17. Parser normalizes and repairs malformed JSON
18. Round-trip: parse→serialize→parse produces equivalent object

**Redundancy Analysis:**
- Properties 1 and 7-9 overlap: Property 7 (required fields) subsumes the structural validation in Property 1
- Properties 3 and 10 overlap: Property 10 (composed root structure) is a specific case of Property 3 (valid design tree)
- Properties 11 and 2 are the same: Both test section ordering
- Properties 14 and 17 overlap: Property 17 (normalization) includes successful parsing from Property 14

**Consolidated Properties:**
1. Section structure validation (combines 1, 7, 8, 9)
2. Section ordering preservation (combines 2, 11)
3. Composition produces valid design (combines 3, 10)
4. Section lookup by ID
5. Partial recomposition preserves unchanged sections (combines 5, 6)
6. ID conflict resolution produces unique IDs
7. Composition applies inter-section styles
8. Serialization round-trip (combines 14, 15, 17, 18)
9. Serialization formatting (16)

### Correctness Properties

### Property 1: Section Structure Validation

*For any* generated DesignSection, it SHALL contain all required fields (sectionId, sectionType, sectionName, rootNode, metadata), the rootNode SHALL be a valid DesignNode, and the metadata SHALL contain required composition information.

**Validates: Requirements 1.1, 3.2, 3.3, 3.4**

### Property 2: Section Ordering Preservation

*For any* set of DesignSections (regardless of input order), when composed, they SHALL appear in the canonical order: Header, Hero, Primary Content, Secondary Content, Footer.

**Validates: Requirements 1.2, 4.3**

### Property 3: Composition Validity

*For any* set of valid DesignSections, composing them SHALL produce a valid ComposedDesign with a root DesignNode of type 'container' containing all section rootNodes as children.

**Validates: Requirements 1.5, 4.1, 4.2**

### Property 4: Section Lookup

*For any* ComposedDesign and any sectionId present in that design, looking up the section by ID SHALL return the correct DesignSection.

**Validates: Requirements 2.1**

### Property 5: Partial Recomposition Preservation

*For any* ComposedDesign, when one section is modified and the design is recomposed, all other sections SHALL remain unchanged (same structure, same node IDs, same content).

**Validates: Requirements 2.5, 2.6**

### Property 6: ID Conflict Resolution

*For any* set of DesignSections containing duplicate node IDs, the ID conflict resolution algorithm SHALL produce sections where all node IDs are unique across the entire design.

**Validates: Requirements 4.4**

### Property 7: Inter-Section Style Application

*For any* set of DesignSections, when composed, the resulting design SHALL have appropriate spacing and transition classes applied between sections according to composition rules.

**Validates: Requirements 4.5**

### Property 8: Serialization Round-Trip

*For any* valid DesignSection, serializing it to JSON string, then parsing that string, then serializing again SHALL produce an equivalent JSON string (accounting for normalization of quotes, whitespace, and trailing commas).

**Validates: Requirements 11.1, 11.2, 11.4, 11.5**

### Property 9: Serialization Formatting

*For any* valid DesignSection, serializing it SHALL produce a JSON string with exactly 2-space indentation at each nesting level.

**Validates: Requirements 11.3**

## Error Handling

### Error Categories

**Validation Errors**
- Invalid section structure (missing required fields)
- Invalid node types within sections
- Schema violations (wrong field types, invalid values)
- Nesting depth violations (< 2 or > 8 levels)

**Generation Errors**
- OpenRouter API failures (timeout, rate limit, invalid response)
- JSON parsing failures (malformed AI output)
- Section generation timeout
- Incomplete section generation

**Composition Errors**
- Missing required sections
- Circular dependencies between sections
- Unresolvable ID conflicts
- Invalid composition rules

**Cache Errors**
- Storage quota exceeded
- Corrupted cache data
- Version not found
- Import validation failure

### Error Handling Strategies

**Validation Errors**
```typescript
try {
  const section = parseSection(jsonString)
  const validation = validateSection(section)
  if (!validation.valid) {
    throw new ValidationError(validation.errors)
  }
} catch (error) {
  if (error instanceof ValidationError) {
    // Show specific validation errors to user
    showValidationErrors(error.errors)
    // Attempt to use previous version from cache
    return cache.retrieve(sectionId, -1)
  }
}
```

**Generation Errors**
```typescript
async function generateSection(options: SectionGeneratorOptions): Promise<DesignSection> {
  const maxRetries = 2
  let attempt = 0
  
  while (attempt < maxRetries) {
    try {
      const result = await generateSectionInternal(options)
      return result
    } catch (error) {
      attempt++
      
      if (error instanceof OpenRouterRequestError) {
        if (error.status >= 500 && attempt < maxRetries) {
          // Retry on server errors
          await delay(1000 * attempt)
          continue
        }
        // Client errors or max retries - use fallback
        return generateFallbackSection(options.sectionType)
      }
      
      if (error instanceof JSONParseError) {
        // Try jsonrepair
        const repaired = jsonrepair(error.content)
        return parseSection(repaired)
      }
      
      throw error
    }
  }
  
  throw new Error(`Failed to generate section after ${maxRetries} attempts`)
}
```

**Composition Errors**
```typescript
function compose(options: ComposerOptions): ComposedDesign {
  const { sections, allowMissingSections, generatePlaceholders } = options
  
  // Validate all sections first
  const validSections: DesignSection[] = []
  const invalidSections: Array<{ section: DesignSection; errors: ValidationError[] }> = []
  
  for (const section of sections) {
    const validation = validateSection(section)
    if (validation.valid) {
      validSections.push(section)
    } else {
      invalidSections.push({ section, errors: validation.errors })
    }
  }
  
  // Handle invalid sections
  if (invalidSections.length > 0) {
    if (!allowMissingSections) {
      throw new CompositionError('Invalid sections found', invalidSections)
    }
    
    if (generatePlaceholders) {
      for (const { section } of invalidSections) {
        validSections.push(createPlaceholderSection(section.sectionType))
      }
    }
  }
  
  // Resolve ID conflicts
  const resolvedSections = resolveIdConflicts(validSections)
  
  // Apply composition rules
  const styledSections = applyCompositionRules(resolvedSections)
  
  // Build final design tree
  return buildComposedDesign(styledSections)
}
```

**Cache Errors**
```typescript
class SectionCacheImpl implements SectionCache {
  store(section: DesignSection): void {
    try {
      const key = this.buildKey(section.sectionId)
      const history = this.getHistory(section.sectionId)
      
      // Add new version
      history.push({
        section,
        timestamp: Date.now(),
        version: history.length + 1
      })
      
      // Keep only last N versions
      const trimmed = history.slice(-this.maxVersions)
      
      localStorage.setItem(key, JSON.stringify(trimmed))
    } catch (error) {
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        // Storage full - cleanup old entries
        this.cleanup()
        // Retry once
        try {
          localStorage.setItem(key, JSON.stringify([{ section, timestamp: Date.now(), version: 1 }]))
        } catch {
          console.error('Failed to store section: storage quota exceeded')
        }
      } else {
        console.error('Failed to store section:', error)
      }
    }
  }
}
```

### Error Recovery Strategies

1. **Graceful Degradation**: If a section fails, continue with other sections
2. **Fallback Content**: Use placeholder sections for failed generations
3. **Version Rollback**: Revert to previous working version from cache
4. **Retry with Backoff**: Retry transient failures with exponential backoff
5. **User Notification**: Show clear, actionable error messages
6. **Partial Success**: Allow partial design generation (some sections complete)

## Testing Strategy

### Dual Testing Approach

This feature requires both property-based testing and example-based testing:

**Property-Based Tests** (using fast-check for TypeScript):
- Section structure validation
- Composition logic
- ID conflict resolution
- Serialization round-trips
- Section ordering
- Minimum 100 iterations per property test

**Example-Based Unit Tests**:
- Specific section type generation
- Cache operations (store, retrieve, cleanup)
- Error handling paths
- Edge cases (empty sections, missing fields)
- Integration with OpenRouter API (mocked)

**Integration Tests**:
- End-to-end section generation flow
- Full design composition from user prompt
- Cache persistence across page reloads
- Streaming progress updates
- UI state management

### Property Test Configuration

All property tests will use the fast-check library with minimum 100 iterations:

```typescript
import fc from 'fast-check'

// Example property test
describe('Property: Section Structure Validation', () => {
  it('should validate that all generated sections have required fields', () => {
    fc.assert(
      fc.property(
        arbitraryDesignSection(),
        (section) => {
          // Feature: incremental-design-editing, Property 1: Section Structure Validation
          expect(section).toHaveProperty('sectionId')
          expect(section).toHaveProperty('sectionType')
          expect(section).toHaveProperty('sectionName')
          expect(section).toHaveProperty('rootNode')
          expect(section).toHaveProperty('metadata')
          expect(section.rootNode.type).toBe('container')
          expect(section.metadata).toHaveProperty('generatedAt')
          expect(section.metadata).toHaveProperty('version')
        }
      ),
      { numRuns: 100 }
    )
  })
})
```

### Test Generators (Arbitraries)

```typescript
// Generator for valid DesignNode
function arbitraryDesignNode(depth: number = 0): fc.Arbitrary<DesignNode> {
  if (depth > 6) {
    // Leaf nodes only at max depth
    return fc.oneof(
      fc.record({
        id: fc.string(),
        name: fc.string(),
        type: fc.constant('text' as const),
        className: fc.string(),
        content: fc.string()
      }),
      fc.record({
        id: fc.string(),
        name: fc.string(),
        type: fc.constant('button' as const),
        className: fc.string(),
        content: fc.string()
      })
    )
  }
  
  return fc.oneof(
    // Container with children
    fc.record({
      id: fc.string(),
      name: fc.string(),
      type: fc.constant('container' as const),
      className: fc.string(),
      children: fc.array(arbitraryDesignNode(depth + 1), { minLength: 1, maxLength: 4 })
    }),
    // Leaf nodes
    fc.record({
      id: fc.string(),
      name: fc.string(),
      type: fc.constant('text' as const),
      className: fc.string(),
      content: fc.string()
    })
  )
}

// Generator for valid DesignSection
function arbitraryDesignSection(): fc.Arbitrary<DesignSection> {
  return fc.record({
    sectionId: fc.uuid(),
    sectionType: fc.oneof(
      fc.constant('header' as const),
      fc.constant('hero' as const),
      fc.constant('primary-content' as const),
      fc.constant('secondary-content' as const),
      fc.constant('footer' as const)
    ),
    sectionName: fc.string(),
    rootNode: arbitraryDesignNode(0).filter(node => node.type === 'container'),
    metadata: fc.record({
      generatedAt: fc.integer({ min: 0 }),
      version: fc.integer({ min: 1 }),
      dependencies: fc.option(fc.array(fc.string())),
      compositionRules: fc.option(fc.record({
        spacing: fc.option(fc.string()),
        background: fc.option(fc.string()),
        transition: fc.option(fc.string())
      }))
    })
  })
}
```

### Unit Test Coverage

**Section Generator** (`src/lib/section-generator.ts`):
- ✓ Generate single section with valid structure
- ✓ Generate all sections in correct order
- ✓ Edit existing section preserves other fields
- ✓ Handle OpenRouter API errors gracefully
- ✓ Stream progress events during generation
- ✓ Parse and validate AI responses

**Design Composer** (`src/lib/design-composer.ts`):
- ✓ Compose valid sections into design tree
- ✓ Resolve ID conflicts with prefixes
- ✓ Apply inter-section spacing rules
- ✓ Handle missing sections with placeholders
- ✓ Preserve section order
- ✓ Validate composed design structure

**Section Cache** (`src/lib/section-cache.ts`):
- ✓ Store section in localStorage
- ✓ Retrieve section by ID and version
- ✓ Maintain version history (max 5)
- ✓ Cleanup expired entries (24h TTL)
- ✓ Export section as JSON string
- ✓ Import and validate section from JSON
- ✓ Handle storage quota errors

**Section Validator** (`src/lib/section-validator.ts`):
- ✓ Validate section schema compliance
- ✓ Check required fields presence
- ✓ Validate node types
- ✓ Check nesting depth (2-8 levels)
- ✓ Return detailed validation errors

**Section Parser** (`src/lib/section-parser.ts`):
- ✓ Parse valid JSON to DesignSection
- ✓ Normalize quotes and whitespace
- ✓ Remove trailing commas
- ✓ Repair malformed JSON with jsonrepair
- ✓ Validate parsed section
- ✓ Return descriptive parse errors

### Integration Test Scenarios

1. **Full Design Generation Flow**
   - User enters prompt
   - System generates 5 sections sequentially
   - Each section streams progress
   - Sections are cached
   - Final design is composed and rendered

2. **Section Edit Flow**
   - User selects node in existing design
   - System identifies parent section
   - User requests edit via AI
   - Only target section is regenerated
   - Design is recomposed with new section
   - Other sections remain unchanged

3. **Cache Persistence**
   - Generate design with sections
   - Reload page
   - Sections are restored from cache
   - Design is recomposed from cached sections

4. **Error Recovery**
   - OpenRouter API fails for one section
   - System uses fallback/placeholder
   - Other sections generate successfully
   - User can retry failed section

## Implementation Plan

### Phase 1: Core Infrastructure (Week 1)

**Tasks:**
1. Define TypeScript types and interfaces
   - DesignSection, SectionMetadata, ComposedDesign
   - SectionGenerator, DesignComposer, SectionCache interfaces
   - Progress and error types

2. Implement Section Validator
   - Schema validation logic
   - Required field checks
   - Node type validation
   - Nesting depth validation

3. Implement Section Parser/Serializer
   - JSON parsing with normalization
   - jsonrepair integration
   - Serialization with formatting
   - Round-trip tests

4. Set up property-based testing infrastructure
   - Install fast-check
   - Create test generators (arbitraries)
   - Write initial property tests

### Phase 2: Section Generation (Week 2)

**Tasks:**
1. Create Section Prompt Templates
   - Header section prompt
   - Hero section prompt
   - Content section prompts
   - Footer section prompt
   - Context injection logic

2. Implement Section Generator
   - Single section generation
   - Sequential multi-section generation
   - Progress event emission
   - Streaming support
   - Error handling and retries

3. Update API Route
   - Add section-based generation endpoint
   - Support section edit requests
   - Stream section progress
   - Maintain backward compatibility

### Phase 3: Composition and Caching (Week 3)

**Tasks:**
1. Implement Design Composer
   - Section combination logic
   - ID conflict resolution
   - Section ordering
   - Inter-section styling
   - Placeholder generation

2. Implement Section Cache
   - localStorage integration
   - Version management
   - History tracking
   - Cleanup logic
   - Import/export functionality

3. Write comprehensive tests
   - Property tests for composition
   - Unit tests for cache
   - Integration tests for full flow

### Phase 4: UI Integration (Week 4)

**Tasks:**
1. Update AIChatPanel
   - Section progress display
   - Section-specific edit mode
   - Context detection for edits
   - Streaming section updates

2. Update CanvasArea
   - Section boundary visualization
   - Section selection for editing
   - Section-aware node selection

3. Add Section Management UI
   - View section history
   - Revert to previous version
   - Export/import sections
   - Regenerate specific section

### Phase 5: Polish and Documentation (Week 5)

**Tasks:**
1. Performance optimization
   - Debounce cache writes
   - Optimize composition algorithm
   - Lazy load section history

2. Error handling improvements
   - Better error messages
   - Recovery suggestions
   - Fallback UI states

3. Documentation
   - API documentation
   - Architecture diagrams
   - Usage examples
   - Migration guide

4. Testing and QA
   - End-to-end testing
   - Performance testing
   - Browser compatibility
   - Edge case validation

## Migration Strategy

### Backward Compatibility

The system must support both legacy full-design generation and new section-based generation:

```typescript
// Detect generation mode from request
interface GenerateRequest {
  prompt: string
  mode?: 'full' | 'sections' // Default: 'sections'
  targetSection?: SectionType // For edits
}

async function handleGenerateRequest(request: GenerateRequest) {
  if (request.mode === 'full') {
    // Legacy path: generate complete design in one pass
    return generateFullDesign(request.prompt)
  }
  
  if (request.targetSection) {
    // Edit mode: regenerate specific section
    return editSection(request.targetSection, request.prompt)
  }
  
  // New path: generate sections sequentially
  return generateSectionBasedDesign(request.prompt)
}
```

### Data Migration

Existing designs in cache need to be converted to section-based format:

```typescript
function migrateExistingDesign(design: DesignNode): DesignSection[] {
  // Heuristic: detect sections by name patterns
  const sections: DesignSection[] = []
  
  if (design.children) {
    for (const child of design.children) {
      const sectionType = detectSectionType(child.name)
      if (sectionType) {
        sections.push({
          sectionId: `migrated-${child.id}`,
          sectionType,
          sectionName: child.name || `${sectionType} Section`,
          rootNode: child,
          metadata: {
            generatedAt: Date.now(),
            version: 1
          }
        })
      }
    }
  }
  
  return sections
}

function detectSectionType(name?: string): SectionType | null {
  if (!name) return null
  const lower = name.toLowerCase()
  
  if (lower.includes('header') || lower.includes('nav')) return 'header'
  if (lower.includes('hero')) return 'hero'
  if (lower.includes('footer')) return 'footer'
  if (lower.includes('primary') || lower.includes('feature')) return 'primary-content'
  if (lower.includes('secondary') || lower.includes('testimonial')) return 'secondary-content'
  
  return null
}
```

### Rollout Plan

1. **Phase 1: Internal Testing** (Week 1)
   - Deploy section-based generation behind feature flag
   - Test with internal users
   - Gather feedback on UX

2. **Phase 2: Beta Release** (Week 2-3)
   - Enable for 10% of users
   - Monitor error rates and performance
   - Collect user feedback

3. **Phase 3: Gradual Rollout** (Week 4)
   - Increase to 50% of users
   - Continue monitoring
   - Fix issues as they arise

4. **Phase 4: Full Release** (Week 5)
   - Enable for 100% of users
   - Make section-based mode default
   - Keep legacy mode available as fallback

## Performance Considerations

### Generation Performance

**Sequential vs Parallel Generation**:
- Current design: Sequential generation (one section at a time)
- Rationale: Provides clear progress feedback, easier error handling
- Future optimization: Parallel generation of independent sections

**Streaming Optimization**:
- Stream each section independently
- Emit preview updates every 350ms
- Buffer small chunks to reduce UI updates

### Composition Performance

**Caching Strategy**:
- Cache composed design after each section completes
- Invalidate cache only for affected sections on edit
- Use memoization for expensive operations (ID resolution, validation)

**Optimization Techniques**:
```typescript
// Memoize ID conflict resolution
const resolveIdConflicts = memoize((sections: DesignSection[]) => {
  // Expensive operation: traverse all nodes
  return resolveIdConflictsInternal(sections)
}, {
  // Cache key: section IDs and versions
  getCacheKey: (sections) => sections.map(s => `${s.sectionId}:${s.metadata.version}`).join(',')
})

// Incremental composition: only recompose changed sections
function recomposeWithChangedSection(
  previousComposition: ComposedDesign,
  changedSection: DesignSection
): ComposedDesign {
  // Find and replace only the changed section
  const updatedSections = previousComposition.sections.map(s =>
    s.sectionId === changedSection.sectionId ? changedSection : s
  )
  
  // Recompose only if necessary
  if (needsRecomposition(previousComposition, changedSection)) {
    return compose({ sections: updatedSections })
  }
  
  // Otherwise, just update the section in place
  return {
    ...previousComposition,
    sections: updatedSections,
    rootNode: replaceSection(previousComposition.rootNode, changedSection)
  }
}
```

### Storage Performance

**Cache Size Management**:
- Limit: 5 versions per section
- Cleanup: Remove entries older than 24 hours
- Compression: Consider LZ-string for large sections

**Storage Quota Handling**:
```typescript
function estimateStorageUsage(): number {
  let total = 0
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith('section-cache-')) {
      const value = localStorage.getItem(key)
      total += (key.length + (value?.length || 0)) * 2 // UTF-16 encoding
    }
  }
  return total
}

function ensureStorageSpace(requiredBytes: number): boolean {
  const available = 5 * 1024 * 1024 - estimateStorageUsage() // 5MB typical limit
  if (available >= requiredBytes) return true
  
  // Cleanup old entries
  cleanup()
  
  const newAvailable = 5 * 1024 * 1024 - estimateStorageUsage()
  return newAvailable >= requiredBytes
}
```

## Security Considerations

### Input Validation

**User Prompts**:
- Sanitize user input before sending to OpenRouter
- Limit prompt length (max 10,000 characters)
- Filter potentially malicious content

**Section JSON**:
- Validate all section JSON against schema
- Sanitize className values (whitelist Tailwind classes)
- Validate URLs in image src fields
- Escape user-generated content in text nodes

### API Security

**OpenRouter Integration**:
- API key stored in environment variables (never client-side)
- Rate limiting on API routes
- Timeout enforcement (120s max)
- Error message sanitization (don't leak API details)

### Storage Security

**localStorage**:
- No sensitive data in cache
- Validate data on retrieval (prevent injection)
- Clear cache on logout (if auth is added)

## Monitoring and Observability

### Metrics to Track

**Generation Metrics**:
- Section generation time (per section type)
- Success rate (per section type)
- Retry rate
- Fallback usage rate

**Composition Metrics**:
- Composition time
- ID conflict frequency
- Validation failure rate

**Cache Metrics**:
- Cache hit rate
- Storage usage
- Cleanup frequency
- Version rollback frequency

**User Experience Metrics**:
- Time to first section
- Time to complete design
- Edit frequency (per section type)
- Error rate (user-facing)

### Logging Strategy

```typescript
// Structured logging for debugging
interface LogEvent {
  timestamp: number
  level: 'debug' | 'info' | 'warn' | 'error'
  component: string
  event: string
  data?: Record<string, unknown>
}

function logSectionGeneration(sectionType: SectionType, duration: number, success: boolean) {
  log({
    timestamp: Date.now(),
    level: success ? 'info' : 'error',
    component: 'SectionGenerator',
    event: 'section_generated',
    data: {
      sectionType,
      duration,
      success
    }
  })
}
```

### Error Tracking

- Integrate with error tracking service (e.g., Sentry)
- Track error frequency by type
- Capture context (section type, user prompt, stack trace)
- Alert on error rate spikes

## Future Enhancements

### Phase 2 Features (Post-MVP)

1. **Parallel Section Generation**
   - Generate independent sections in parallel
   - Reduce total generation time
   - Requires careful progress tracking

2. **Section Templates**
   - Pre-built section templates
   - User can select template before generation
   - Faster generation for common patterns

3. **Section Marketplace**
   - Share sections between users
   - Community-contributed sections
   - Rating and review system

4. **Advanced Composition Rules**
   - User-defined composition rules
   - Conditional styling based on section content
   - Responsive composition strategies

5. **Section Dependencies**
   - Declare dependencies between sections
   - Automatic regeneration of dependent sections
   - Validation of dependency constraints

6. **Collaborative Editing**
   - Multiple users editing different sections
   - Real-time synchronization
   - Conflict resolution

7. **Version Control**
   - Git-like branching for designs
   - Merge section changes
   - Diff visualization

8. **AI-Powered Section Suggestions**
   - Suggest sections based on existing design
   - Auto-complete partial designs
   - Style consistency recommendations

## Conclusion

This design document specifies a comprehensive section-based design generation system that addresses the limitations of the current full-design approach. By breaking designs into independent, composable sections, we enable:

- **Faster iterations**: Edit specific sections without regenerating everything
- **Better user experience**: Clear progress feedback during generation
- **More reliable results**: Smaller, focused AI prompts produce better output
- **Flexible workflows**: Mix AI generation with manual editing at section level
- **Version control**: Track and revert section changes independently

The implementation follows a phased approach, starting with core infrastructure and gradually adding features. Property-based testing ensures correctness of critical algorithms (composition, parsing, validation), while example-based tests cover integration points and edge cases.

The system maintains backward compatibility with existing full-design generation, allowing for gradual migration and rollout. Performance optimizations (caching, memoization, incremental composition) ensure the system scales well as designs grow in complexity.

Future enhancements (parallel generation, templates, marketplace) provide a clear roadmap for continued improvement beyond the MVP.
