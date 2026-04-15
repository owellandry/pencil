import { DesignNode } from './design'

/**
 * Section types representing logical divisions of a design
 * Sections are composed in this fixed order: header → hero → primary-content → secondary-content → footer
 */
export type SectionType = 
  | 'header'
  | 'hero'
  | 'primary-content'
  | 'secondary-content'
  | 'footer'

/**
 * Metadata for a design section including dependencies and composition rules
 */
export interface SectionMetadata {
  /** Other sections this section depends on */
  dependencies?: SectionType[]
  /** Rules for composing this section with others */
  compositionRules?: {
    spacing?: string
    background?: string
    transition?: string
  }
  /** Timestamp when the section was generated */
  generatedAt: number
  /** Version number for tracking section history */
  version: number
}

/**
 * A complete design section with metadata
 * Represents an independent, composable unit of a design
 */
export interface DesignSection {
  /** Unique identifier for this section instance */
  sectionId: string
  /** Type of section (header, hero, etc.) */
  sectionType: SectionType
  /** Human-readable name for the section */
  sectionName: string
  /** Root design node containing the section's visual tree */
  rootNode: DesignNode
  /** Additional metadata for composition and versioning */
  metadata: SectionMetadata
}

/**
 * A complete design composed from multiple sections
 */
export interface ComposedDesign {
  /** All sections that make up this design */
  sections: DesignSection[]
  /** Root node containing all section roots as children */
  rootNode: DesignNode
  /** Timestamp when the design was composed */
  composedAt: number
}

/**
 * Progress tracking for section generation
 */
export interface SectionProgress {
  /** Type of section being generated */
  sectionType: SectionType
  /** Current status of generation */
  status: 'pending' | 'generating' | 'complete' | 'error'
  /** Optional progress percentage (0-100) */
  progress?: number
  /** Error message if status is 'error' */
  error?: string
}

/**
 * Cached section entry with timestamp and version
 */
export interface CachedSection {
  /** The cached section data */
  section: DesignSection
  /** When this version was cached */
  timestamp: number
  /** Version number of this cached entry */
  version: number
}

/**
 * Result of validating a section
 */
export interface ValidationResult {
  /** Whether the section passed validation */
  valid: boolean
  /** List of validation errors (empty if valid) */
  errors: ValidationError[]
}

/**
 * A specific validation error with location and severity
 */
export interface ValidationError {
  /** Path to the problematic field (e.g., "rootNode.children[0].type") */
  path: string
  /** Human-readable error message */
  message: string
  /** Severity level of the error */
  severity: 'error' | 'warning'
}
