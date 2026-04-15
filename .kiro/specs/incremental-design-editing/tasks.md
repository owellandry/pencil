# Implementation Plan: Incremental Design Editing

## Overview

This implementation plan breaks down the section-based design generation system into discrete coding tasks. The system will generate designs as independent sections (Header, Hero, Primary Content, Secondary Content, Footer) that can be edited individually and composed into complete designs. Implementation follows 5 phases: Core Infrastructure, Section Generation, Composition and Caching, UI Integration, and Polish.

## Tasks

- [ ] 1. Set up core type definitions and interfaces
  - Create `src/types/section.ts` with all section-related types
  - Define `SectionType`, `DesignSection`, `SectionMetadata`, `ComposedDesign` types
  - Define `SectionProgress`, `CachedSection`, `ValidationResult`, `ValidationError` types
  - Export all interfaces for use across the application
  - _Requirements: 3.2, 3.3, 3.4_

- [ ] 2. Implement Section Validator
  - [ ] 2.1 Create `src/lib/section-validator.ts` with validation logic
    - Implement `validateSection(section: DesignSection): ValidationResult` function
    - Check for required fields: sectionId, sectionType, sectionName, rootNode, metadata
    - Validate rootNode is a container type
    - Validate metadata contains generatedAt and version
    - Validate node types within section (container, text, button, image, icon)
    - Check nesting depth is between 2 and 8 levels
    - Return detailed validation errors with path and message
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 8.2, 8.3, 10.4, 10.5_
  
  - [ ]* 2.2 Write property test for section structure validation
    - **Property 1: Section Structure Validation**
    - **Validates: Requirements 1.1, 3.2, 3.3, 3.4**
    - Generate arbitrary DesignSections and verify all required fields present
    - Verify rootNode is valid DesignNode of type container
    - Verify metadata contains required fields
    - Use fast-check with minimum 100 iterations

- [ ] 3. Implement Section Parser and Serializer
  - [ ] 3.1 Create `src/lib/section-parser.ts` with parsing logic
    - Implement `parseSection(jsonString: string): DesignSection` function
    - Normalize quotes and whitespace in JSON
    - Remove trailing commas
    - Integrate jsonrepair for malformed JSON recovery
    - Validate parsed section using section-validator
    - Return descriptive errors with position information on failure
    - _Requirements: 11.1, 11.4, 11.7_
  
  - [ ] 3.2 Create `src/lib/section-serializer.ts` with serialization logic
    - Implement `serializeSection(section: DesignSection): string` function
    - Format JSON with 2-space indentation
    - Ensure consistent field ordering
    - _Requirements: 11.2, 11.3_
  
  - [ ]* 3.3 Write property test for serialization round-trip
    - **Property 8: Serialization Round-Trip**
    - **Validates: Requirements 11.1, 11.2, 11.4, 11.5**
    - Generate arbitrary DesignSections
    - Serialize to JSON, parse back, serialize again
    - Verify final JSON is equivalent to first serialization
    - Account for normalization of quotes, whitespace, trailing commas
  
  - [ ]* 3.4 Write property test for serialization formatting
    - **Property 9: Serialization Formatting**
    - **Validates: Requirements 11.3**
    - Generate arbitrary DesignSections and serialize
    - Verify output has exactly 2-space indentation at each nesting level
    - Check indentation consistency throughout the JSON string

- [ ] 4. Set up property-based testing infrastructure
  - [ ] 4.1 Install fast-check testing library
    - Run `bun add -d fast-check @types/node`
    - Verify installation in package.json
    - _Requirements: Testing Strategy_
  
  - [ ] 4.2 Create test generators in `src/lib/__tests__/arbitraries.ts`
    - Implement `arbitraryDesignNode(depth: number): fc.Arbitrary<DesignNode>`
    - Implement `arbitraryDesignSection(): fc.Arbitrary<DesignSection>`
    - Implement `arbitrarySectionType(): fc.Arbitrary<SectionType>`
    - Ensure generated nodes respect depth limits (max 6 levels)
    - Ensure containers have children, leaf nodes don't
    - _Requirements: Testing Strategy_

- [ ] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Create Section Prompt Templates
  - [ ] 6.1 Create `src/lib/section-prompts.ts` with prompt templates
    - Define `SectionPromptTemplate` interface with purpose, components, constraints, examples
    - Create template for Header section (navbar, logo, navigation links, header actions)
    - Create template for Hero section (headline, supporting text, CTA buttons, hero media)
    - Create template for Primary Content section (cards, grids, images, text blocks)
    - Create template for Secondary Content section (supporting content patterns)
    - Create template for Footer section (footer columns, links, legal text)
    - Implement `buildSectionPrompt(sectionType, userPrompt, context)` function
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 7. Implement Section Generator
  - [ ] 7.1 Create `src/lib/section-generator.ts` with generation logic
    - Implement `generateSection(options: SectionGeneratorOptions): Promise<DesignSection>`
    - Use section-prompts to build specialized prompts
    - Call OpenRouter API with section-specific prompt
    - Parse streaming response and extract section JSON
    - Use section-parser to parse and validate response
    - Emit progress events via onProgress callback
    - Emit chunk events via onChunk callback for streaming
    - Emit preview events via onPreview callback
    - Handle errors with retry logic (max 2 retries)
    - Integrate jsonrepair for malformed responses
    - _Requirements: 1.1, 1.3, 6.1, 6.2, 6.3, 10.1, 10.2_
  
  - [ ] 7.2 Implement multi-section generation
    - Implement `generateAllSections(userPrompt, onProgress): Promise<DesignSection[]>`
    - Generate sections in order: header, hero, primary-content, secondary-content, footer
    - Emit progress events for each section (pending, generating, complete, error)
    - Continue generation if one section fails (graceful degradation)
    - Return array of successfully generated sections
    - _Requirements: 1.2, 6.4, 6.5, 6.6_
  
  - [ ] 7.3 Implement section editing
    - Implement `editSection(sectionId, editPrompt, onProgress): Promise<DesignSection>`
    - Load existing section from cache
    - Build edit prompt with existing section context
    - Generate updated section preserving sectionId
    - Increment version number in metadata
    - _Requirements: 2.1, 2.2, 2.3_

- [ ] 8. Update API route for section-based generation
  - [ ] 8.1 Modify `app/api/generate-design/route.ts` to support sections
    - Add `mode` parameter to request body ('full' | 'sections')
    - Add `targetSection` parameter for edit requests
    - Implement section-based generation path using SectionGenerator
    - Stream section progress events as SSE
    - Maintain backward compatibility with full-design mode
    - _Requirements: 1.1, 2.1, Migration Strategy_
  
  - [ ] 8.2 Add section streaming support
    - Emit SSE events for section progress (type: 'section-progress')
    - Emit SSE events for section completion (type: 'section-complete')
    - Emit SSE events for final composition (type: 'design-complete')
    - Include section metadata in events
    - _Requirements: 6.1, 6.2, 6.3_

- [ ] 9. Checkpoint - Test API integration
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 10. Implement Design Composer
  - [ ] 10.1 Create `src/lib/design-composer.ts` with composition logic
    - Implement `compose(options: ComposerOptions): ComposedDesign` function
    - Validate all sections using section-validator
    - Sort sections in canonical order (header, hero, primary, secondary, footer)
    - Create root container node with flex-col layout
    - Add section rootNodes as children of root container
    - Set composedAt timestamp
    - _Requirements: 1.5, 4.1, 4.2, 4.3_
  
  - [ ] 10.2 Implement ID conflict resolution
    - Implement `resolveIdConflicts(sections: DesignSection[]): DesignSection[]`
    - Traverse all nodes in all sections to collect IDs
    - Detect duplicate IDs across sections
    - Prefix conflicting IDs with section type (e.g., 'header-nav-1')
    - Return sections with unique IDs
    - _Requirements: 4.4_
  
  - [ ] 10.3 Implement composition rules application
    - Implement `applyCompositionRules(sections: DesignSection[]): DesignSection[]`
    - Apply spacing rules from section metadata
    - Apply background transitions between sections
    - Apply transition effects from metadata
    - _Requirements: 4.5_
  
  - [ ] 10.4 Implement placeholder generation for missing sections
    - Implement `createPlaceholderSection(sectionType: SectionType): DesignSection`
    - Generate minimal valid section with error message
    - Use when allowMissingSections is true and section is invalid
    - _Requirements: 4.6, 10.3_
  
  - [ ]* 10.5 Write property test for section ordering
    - **Property 2: Section Ordering Preservation**
    - **Validates: Requirements 1.2, 4.3**
    - Generate arbitrary sets of DesignSections in random order
    - Compose them and verify output order is always: header, hero, primary, secondary, footer
  
  - [ ]* 10.6 Write property test for composition validity
    - **Property 3: Composition Validity**
    - **Validates: Requirements 1.5, 4.1, 4.2**
    - Generate arbitrary sets of valid DesignSections
    - Compose them and verify result is valid ComposedDesign
    - Verify root node is container type
    - Verify all section rootNodes are children of root
  
  - [ ]* 10.7 Write property test for ID conflict resolution
    - **Property 6: ID Conflict Resolution**
    - **Validates: Requirements 4.4**
    - Generate sections with intentionally duplicate node IDs
    - Run resolveIdConflicts and verify all IDs are unique
    - Verify no ID appears more than once in the entire design tree

- [ ] 11. Implement Section Cache
  - [ ] 11.1 Create `src/lib/section-cache.ts` with caching logic
    - Implement `SectionCache` class with localStorage backend
    - Implement `store(section: DesignSection): void` method
    - Implement `retrieve(sectionId, version?): DesignSection | null` method
    - Implement `getHistory(sectionId): CachedSection[]` method
    - Implement `revert(sectionId, version): DesignSection | null` method
    - Implement `cleanup(): void` method to remove entries older than 24 hours
    - Implement `export(sectionId): string` method
    - Implement `import(sectionJson): DesignSection` method
    - Implement `clear(): void` method
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 12.3, 12.4, 12.5, 12.6_
  
  - [ ] 11.2 Add version management
    - Store up to 5 versions per section
    - Trim old versions when storing new ones
    - Include timestamp and version number in cache entries
    - _Requirements: 7.1, 7.2_
  
  - [ ] 11.3 Add storage quota handling
    - Catch QuotaExceededError when storing
    - Run cleanup() and retry once on quota error
    - Log error if retry fails
    - _Requirements: 10.2_
  
  - [ ]* 11.4 Write unit tests for cache operations
    - Test store and retrieve with valid sections
    - Test version history (max 5 versions)
    - Test cleanup removes entries older than 24 hours
    - Test export produces valid JSON string
    - Test import validates and parses JSON
    - Test storage quota error handling
  
  - [ ]* 11.5 Write property test for section lookup
    - **Property 4: Section Lookup**
    - **Validates: Requirements 2.1**
    - Generate arbitrary ComposedDesign
    - For each section in the design, verify lookup by sectionId returns correct section
  
  - [ ]* 11.6 Write property test for partial recomposition
    - **Property 5: Partial Recomposition Preservation**
    - **Validates: Requirements 2.5, 2.6**
    - Generate arbitrary ComposedDesign
    - Modify one section and recompose
    - Verify all other sections unchanged (same structure, IDs, content)

- [ ] 12. Checkpoint - Test composition and caching
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Update AIChatPanel for section-based generation
  - [ ] 13.1 Modify `src/components/layout/AIChatPanel.tsx` for section progress
    - Add state for section progress tracking (`SectionProgress[]`)
    - Parse 'section-progress' SSE events from API
    - Parse 'section-complete' SSE events from API
    - Display progress indicators for each section (pending, generating, complete, error)
    - Show which section is currently being generated
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
  
  - [ ] 13.2 Add section edit mode detection
    - When aiEditTargetNode is set, detect which section it belongs to
    - Display section context in chat panel
    - Send targetSection parameter in API request for edits
    - _Requirements: 2.1, 9.1, 9.2, 9.5_
  
  - [ ] 13.3 Add section context detection from prompts
    - Implement `detectSectionFromPrompt(prompt: string): SectionType | null`
    - Map keywords (navbar, hero, footer, etc.) to section types
    - Show detected section to user before generating
    - Allow user to override detected section
    - _Requirements: 9.2, 9.3, 9.4_

- [ ] 14. Update CanvasArea for section visualization
  - [ ] 14.1 Modify `src/components/layout/CanvasArea.tsx` for section boundaries
    - Add visual indicators for section boundaries in design tree
    - Highlight section being edited when aiEditTargetNode is set
    - Show section names in layer tree
    - _Requirements: 9.5_
  
  - [ ] 14.2 Add section-aware node selection
    - When node is selected, identify parent section
    - Pass section information to parent App component
    - Enable "Edit this section with AI" action
    - _Requirements: 9.1_

- [ ] 15. Add Section Management UI
  - [ ] 15.1 Create `src/components/shared/SectionManager.tsx` component
    - Display list of sections in current design
    - Show section type, name, and version
    - Add "View History" button for each section
    - Add "Revert" button to restore previous version
    - Add "Regenerate" button to regenerate section from scratch
    - Add "Export" button to download section JSON
    - _Requirements: 12.3, 12.4_
  
  - [ ] 15.2 Add section import functionality
    - Add "Import Section" button
    - File picker for JSON files
    - Validate imported JSON using section-validator
    - Insert imported section into design
    - _Requirements: 7.6, 12.6_
  
  - [ ] 15.3 Integrate SectionManager into CanvasArea
    - Add collapsible "Sections" panel in CanvasArea
    - Show SectionManager component in panel
    - Update when design changes

- [ ] 16. Implement API functions for section editing
  - [ ] 16.1 Create `src/lib/section-api.ts` with public API
    - Implement `editSection(sectionId, prompt): Promise<DesignSection>`
    - Implement `regenerateSection(sectionId): Promise<DesignSection>`
    - Implement `getSectionHistory(sectionId): CachedSection[]`
    - Implement `revertSection(sectionId, version): DesignSection | null`
    - Implement `exportSection(sectionId): string`
    - Implement `importSection(sectionJson): DesignSection`
    - All functions return Promises or throw descriptive errors
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

- [ ] 17. Add error handling and recovery
  - [ ] 17.1 Implement error recovery in section-generator
    - Add retry logic with exponential backoff (max 2 retries)
    - Use jsonrepair for malformed JSON responses
    - Fall back to previous version from cache on failure
    - Generate placeholder section if no previous version exists
    - _Requirements: 10.1, 10.2, 10.3_
  
  - [ ] 17.2 Add user-facing error messages
    - Create `src/components/shared/ErrorMessage.tsx` component
    - Display specific error messages for validation failures
    - Show which section failed and why
    - Provide recovery actions (retry, revert, skip)
    - _Requirements: 10.6_
  
  - [ ] 17.3 Add error boundaries for UI components
    - Wrap AIChatPanel in error boundary
    - Wrap CanvasArea in error boundary
    - Show fallback UI on component errors
    - Log errors for debugging

- [ ] 18. Checkpoint - Test end-to-end flows
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 19. Add performance optimizations
  - [ ] 19.1 Implement composition memoization
    - Memoize `resolveIdConflicts` based on section IDs and versions
    - Memoize `applyCompositionRules` based on section metadata
    - Use cache keys that invalidate when sections change
    - _Requirements: Performance Considerations_
  
  - [ ] 19.2 Implement incremental recomposition
    - Create `recomposeWithChangedSection(previousComposition, changedSection)`
    - Only recompose if section boundaries or dependencies changed
    - Otherwise, replace section in place without full recomposition
    - _Requirements: Performance Considerations_
  
  - [ ] 19.3 Optimize cache writes
    - Debounce cache writes by 500ms
    - Batch multiple section updates
    - Avoid writing unchanged sections
    - _Requirements: Performance Considerations_

- [ ] 20. Add backward compatibility support
  - [ ] 20.1 Implement full-design mode in API route
    - Keep existing full-design generation as fallback
    - Use `mode: 'full'` parameter to trigger legacy path
    - Default to section-based mode for new requests
    - _Requirements: Migration Strategy_
  
  - [ ] 20.2 Implement design migration utility
    - Create `src/lib/design-migration.ts` with migration logic
    - Implement `migrateExistingDesign(design: DesignNode): DesignSection[]`
    - Detect sections by name patterns (header, hero, footer, etc.)
    - Convert each detected section to DesignSection format
    - Store migrated sections in cache
    - _Requirements: Migration Strategy_

- [ ] 21. Write integration tests
  - [ ]* 21.1 Test full design generation flow
    - Mock OpenRouter API responses
    - Generate all 5 sections sequentially
    - Verify sections are cached
    - Verify final design is composed correctly
    - Verify streaming events are emitted
  
  - [ ]* 21.2 Test section edit flow
    - Generate initial design
    - Select node in specific section
    - Request edit via AI
    - Verify only target section is regenerated
    - Verify other sections remain unchanged
    - Verify design is recomposed with updated section
  
  - [ ]* 21.3 Test cache persistence
    - Generate design with sections
    - Simulate page reload (clear state, keep localStorage)
    - Restore sections from cache
    - Verify design is recomposed from cached sections
  
  - [ ]* 21.4 Test error recovery
    - Mock OpenRouter API failure for one section
    - Verify system continues with other sections
    - Verify placeholder or previous version is used
    - Verify user sees error message
    - Verify retry functionality works

- [ ] 22. Add documentation
  - [ ] 22.1 Document section-based architecture
    - Create inline code comments for key functions
    - Document type interfaces with JSDoc
    - Add README section explaining section-based generation
    - _Requirements: Implementation Plan Phase 5_
  
  - [ ] 22.2 Document API usage
    - Document section-api functions with examples
    - Document API route parameters and responses
    - Add examples of section prompts
    - _Requirements: Implementation Plan Phase 5_

- [ ] 23. Final checkpoint - Complete testing and validation
  - Run all property-based tests (minimum 100 iterations each)
  - Run all unit tests
  - Run all integration tests
  - Verify no TypeScript errors with `bun run typecheck`
  - Verify no linting errors with `bun run lint`
  - Test manually in browser with various prompts
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties (minimum 100 iterations)
- Unit tests validate specific examples and edge cases
- Integration tests validate end-to-end flows
- Implementation uses TypeScript with Next.js 16, React 19, and Bun
- Testing uses fast-check for property-based tests
- All code follows existing project structure and patterns
