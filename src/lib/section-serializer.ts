import { DesignSection } from '@/types/section'

/**
 * Serializes a DesignSection object to a formatted JSON string
 * 
 * Features:
 * - 2-space indentation for readability
 * - Consistent field ordering for predictable output
 * - Proper JSON formatting with double quotes
 * 
 * @param section - DesignSection object to serialize
 * @returns Formatted JSON string with 2-space indentation
 * 
 * **Validates: Requirements 11.2, 11.3**
 */
export function serializeSection(section: DesignSection): string {
  // Use JSON.stringify with 2-space indentation
  // The replacer function ensures consistent field ordering
  return JSON.stringify(section, fieldOrderReplacer, 2)
}

/**
 * Custom replacer function for JSON.stringify that ensures consistent field ordering
 * 
 * Field order for DesignSection:
 * 1. sectionId
 * 2. sectionType
 * 3. sectionName
 * 4. rootNode
 * 5. metadata
 * 
 * Field order for metadata:
 * 1. generatedAt
 * 2. version
 * 3. dependencies (optional)
 * 4. compositionRules (optional)
 * 
 * @param key - The key being stringified
 * @param value - The value being stringified
 * @returns The value with ordered keys if it's an object
 */
function fieldOrderReplacer(key: string, value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value
  }

  // Handle arrays - preserve order
  if (Array.isArray(value)) {
    return value
  }

  const obj = value as Record<string, unknown>

  // Check if this is a DesignSection (has sectionId and sectionType)
  if ('sectionId' in obj && 'sectionType' in obj) {
    const ordered: Record<string, unknown> = {}
    
    // Define field order for DesignSection
    const fieldOrder = ['sectionId', 'sectionType', 'sectionName', 'rootNode', 'metadata']
    
    // Add fields in specified order
    for (const field of fieldOrder) {
      if (field in obj) {
        ordered[field] = obj[field]
      }
    }
    
    // Add any remaining fields (shouldn't happen, but be safe)
    for (const field in obj) {
      if (!(field in ordered)) {
        ordered[field] = obj[field]
      }
    }
    
    return ordered
  }

  // Check if this is metadata (has generatedAt and version)
  if ('generatedAt' in obj && 'version' in obj) {
    const ordered: Record<string, unknown> = {}
    
    // Define field order for metadata
    const fieldOrder = ['generatedAt', 'version', 'dependencies', 'compositionRules']
    
    // Add fields in specified order
    for (const field of fieldOrder) {
      if (field in obj) {
        ordered[field] = obj[field]
      }
    }
    
    // Add any remaining fields
    for (const field in obj) {
      if (!(field in ordered)) {
        ordered[field] = obj[field]
      }
    }
    
    return ordered
  }

  // For other objects (like DesignNode), preserve insertion order
  return value
}
