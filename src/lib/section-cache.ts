import { DesignSection, CachedSection } from '@/types/section'
import { parseSection } from './section-parser'
import { serializeSection } from './section-serializer'

/**
 * Configuration options for SectionCache
 */
export interface SectionCacheOptions {
  /** Maximum number of versions to keep per section (default: 5) */
  maxVersions?: number
  /** Time-to-live in hours for cached entries (default: 24) */
  ttlHours?: number
  /** Storage key prefix for localStorage (default: 'section-cache-') */
  storageKey?: string
}

/**
 * SectionCache manages versioned storage of design sections in browser localStorage
 * 
 * Features:
 * - Stores up to N versions per section (default: 5)
 * - Automatic cleanup of entries older than TTL (default: 24 hours)
 * - Version management with timestamps
 * - Import/export functionality
 * - Storage quota handling with automatic cleanup and retry
 * 
 * **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.6**
 */
export class SectionCache {
  private readonly maxVersions: number
  private readonly ttlHours: number
  private readonly storageKeyPrefix: string

  constructor(options: SectionCacheOptions = {}) {
    this.maxVersions = options.maxVersions ?? 5
    this.ttlHours = options.ttlHours ?? 24
    this.storageKeyPrefix = options.storageKey ?? 'section-cache-'
  }

  /**
   * Builds the localStorage key for a section
   */
  private buildKey(sectionId: string): string {
    return `${this.storageKeyPrefix}${sectionId}`
  }

  /**
   * Stores a section in the cache with version management
   * 
   * Process:
   * 1. Retrieve existing history for the section
   * 2. Add new version with timestamp
   * 3. Trim to keep only last N versions
   * 4. Store in localStorage
   * 5. Handle QuotaExceededError by running cleanup and retrying once
   * 
   * @param section - DesignSection to store
   * 
   * **Validates: Requirements 7.1, 7.2**
   */
  store(section: DesignSection): void {
    const key = this.buildKey(section.sectionId)
    const history = this.getHistory(section.sectionId)

    // Add new version
    const newEntry: CachedSection = {
      section,
      timestamp: Date.now(),
      version: history.length > 0 ? history[history.length - 1].version + 1 : 1
    }

    history.push(newEntry)

    // Keep only last N versions
    const trimmed = history.slice(-this.maxVersions)

    try {
      localStorage.setItem(key, JSON.stringify(trimmed))
    } catch (error) {
      // Handle storage quota exceeded
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        // Run cleanup to free space
        this.cleanup()

        // Retry once
        try {
          localStorage.setItem(key, JSON.stringify(trimmed))
        } catch (retryError) {
          console.error('Failed to store section after cleanup: storage quota exceeded')
        }
      } else {
        console.error('Failed to store section:', error)
      }
    }
  }

  /**
   * Retrieves a section from the cache
   * 
   * @param sectionId - ID of the section to retrieve
   * @param version - Optional version number (default: latest version)
   * @returns DesignSection if found, null otherwise
   * 
   * **Validates: Requirements 7.3**
   */
  retrieve(sectionId: string, version?: number): DesignSection | null {
    const history = this.getHistory(sectionId)

    if (history.length === 0) {
      return null
    }

    // If no version specified, return latest
    if (version === undefined) {
      return history[history.length - 1].section
    }

    // Find specific version
    const entry = history.find(e => e.version === version)
    return entry ? entry.section : null
  }

  /**
   * Gets the complete version history for a section
   * 
   * @param sectionId - ID of the section
   * @returns Array of CachedSection entries (empty if not found)
   * 
   * **Validates: Requirements 7.2**
   */
  getHistory(sectionId: string): CachedSection[] {
    const key = this.buildKey(sectionId)

    try {
      const data = localStorage.getItem(key)
      if (!data) {
        return []
      }

      const parsed = JSON.parse(data)
      
      // Validate that it's an array
      if (!Array.isArray(parsed)) {
        console.error(`Invalid cache data for ${sectionId}: not an array`)
        return []
      }

      return parsed as CachedSection[]
    } catch (error) {
      console.error(`Failed to retrieve history for ${sectionId}:`, error)
      return []
    }
  }

  /**
   * Reverts a section to a previous version
   * 
   * @param sectionId - ID of the section
   * @param version - Version number to revert to
   * @returns The reverted DesignSection if found, null otherwise
   * 
   * **Validates: Requirements 7.3**
   */
  revert(sectionId: string, version: number): DesignSection | null {
    const section = this.retrieve(sectionId, version)
    
    if (!section) {
      return null
    }

    // Store the reverted section as a new version
    // This preserves history and allows re-reverting if needed
    this.store({
      ...section,
      metadata: {
        ...section.metadata,
        version: section.metadata.version + 1,
        generatedAt: Date.now()
      }
    })

    return section
  }

  /**
   * Removes cache entries older than TTL (default: 24 hours)
   * 
   * Process:
   * 1. Iterate through all localStorage keys with cache prefix
   * 2. Load each entry and check timestamps
   * 3. Remove entries older than TTL
   * 4. Update localStorage with cleaned entries
   * 
   * **Validates: Requirements 7.5**
   */
  cleanup(): void {
    const now = Date.now()
    const ttlMs = this.ttlHours * 60 * 60 * 1000

    // Find all cache keys
    const keysToClean: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(this.storageKeyPrefix)) {
        keysToClean.push(key)
      }
    }

    // Clean each key
    for (const key of keysToClean) {
      try {
        const data = localStorage.getItem(key)
        if (!data) continue

        const history = JSON.parse(data) as CachedSection[]
        
        // Filter out entries older than TTL
        const cleaned = history.filter(entry => {
          const age = now - entry.timestamp
          return age < ttlMs
        })

        // Update or remove the key
        if (cleaned.length > 0) {
          localStorage.setItem(key, JSON.stringify(cleaned))
        } else {
          localStorage.removeItem(key)
        }
      } catch (error) {
        console.error(`Failed to cleanup ${key}:`, error)
      }
    }
  }

  /**
   * Exports a section as a JSON string
   * 
   * @param sectionId - ID of the section to export
   * @returns JSON string representation of the latest version, or empty string if not found
   * 
   * **Validates: Requirements 7.6**
   */
  export(sectionId: string): string {
    const section = this.retrieve(sectionId)
    
    if (!section) {
      return ''
    }

    return serializeSection(section)
  }

  /**
   * Imports a section from a JSON string
   * 
   * Process:
   * 1. Parse JSON string to DesignSection
   * 2. Validate the section
   * 3. Store in cache
   * 4. Return the imported section
   * 
   * @param sectionJson - JSON string representation of a DesignSection
   * @returns The imported and validated DesignSection
   * @throws SectionParseError if JSON is invalid or validation fails
   * 
   * **Validates: Requirements 7.6**
   */
  import(sectionJson: string): DesignSection {
    // Parse and validate the section
    const section = parseSection(sectionJson)

    // Store in cache
    this.store(section)

    return section
  }

  /**
   * Clears all cached sections
   * 
   * Removes all entries with the cache prefix from localStorage
   */
  clear(): void {
    const keysToRemove: string[] = []
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(this.storageKeyPrefix)) {
        keysToRemove.push(key)
      }
    }

    for (const key of keysToRemove) {
      localStorage.removeItem(key)
    }
  }
}
