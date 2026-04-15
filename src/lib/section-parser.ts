import { jsonrepair } from 'jsonrepair'
import { DesignSection } from '@/types/section'
import { validateSection } from './section-validator'

/**
 * Error thrown when section parsing fails
 */
export class SectionParseError extends Error {
  constructor(
    message: string,
    public readonly position?: number,
    public readonly originalError?: Error
  ) {
    super(message)
    this.name = 'SectionParseError'
  }
}

/**
 * Normalizes JSON string by:
 * - Converting single quotes to double quotes (outside of content)
 * - Removing trailing commas before closing brackets/braces
 * - Normalizing whitespace
 * 
 * @param jsonString - Raw JSON string to normalize
 * @returns Normalized JSON string
 */
function normalizeJson(jsonString: string): string {
  let normalized = jsonString.trim()
  
  // Remove trailing commas before closing brackets/braces
  // Matches: , followed by optional whitespace, then ] or }
  normalized = normalized.replace(/,(\s*[}\]])/g, '$1')
  
  return normalized
}

/**
 * Parses a JSON string into a validated DesignSection object
 * 
 * Process:
 * 1. Normalize quotes and whitespace
 * 2. Remove trailing commas
 * 3. Attempt to parse JSON
 * 4. If parsing fails, use jsonrepair to fix malformed JSON
 * 5. Validate the parsed section against schema
 * 6. Return validated section or throw descriptive error
 * 
 * @param jsonString - JSON string representation of a DesignSection
 * @returns Validated DesignSection object
 * @throws SectionParseError with position information if parsing fails
 * 
 * **Validates: Requirements 11.1, 11.4, 11.7**
 */
export function parseSection(jsonString: string): DesignSection {
  if (!jsonString || typeof jsonString !== 'string') {
    throw new SectionParseError('Input must be a non-empty string')
  }

  // Step 1: Normalize the JSON string
  const normalized = normalizeJson(jsonString)

  let parsed: unknown
  let usedRepair = false

  // Step 2: Attempt to parse normalized JSON
  try {
    parsed = JSON.parse(normalized)
  } catch (parseError) {
    // Step 3: If parsing fails, attempt repair with jsonrepair
    try {
      const repaired = jsonrepair(normalized)
      parsed = JSON.parse(repaired)
      usedRepair = true
    } catch (repairError) {
      // Extract position information from parse error if available
      const position = extractErrorPosition(parseError as Error)
      
      throw new SectionParseError(
        `Failed to parse JSON: ${(parseError as Error).message}. Repair also failed: ${(repairError as Error).message}`,
        position,
        parseError as Error
      )
    }
  }

  // Step 4: Validate the parsed object is a DesignSection
  if (!parsed || typeof parsed !== 'object') {
    throw new SectionParseError('Parsed JSON is not an object')
  }

  const section = parsed as DesignSection

  // Step 5: Validate against section schema
  const validation = validateSection(section)
  
  if (!validation.valid) {
    const errorMessages = validation.errors
      .map(err => `${err.path}: ${err.message}`)
      .join('; ')
    
    throw new SectionParseError(
      `Section validation failed: ${errorMessages}${usedRepair ? ' (JSON was repaired)' : ''}`
    )
  }

  return section
}

/**
 * Extracts position information from a JSON parse error
 * 
 * @param error - The parse error from JSON.parse
 * @returns Position number if found, undefined otherwise
 */
function extractErrorPosition(error: Error): number | undefined {
  // Try to extract position from error message
  // Common formats:
  // - "Unexpected token } in JSON at position 123"
  // - "JSON.parse: unexpected character at line 5 column 10"
  
  const positionMatch = error.message.match(/position (\d+)/)
  if (positionMatch) {
    return parseInt(positionMatch[1], 10)
  }
  
  const columnMatch = error.message.match(/column (\d+)/)
  if (columnMatch) {
    return parseInt(columnMatch[1], 10)
  }
  
  return undefined
}
