import { DesignSection, SectionType, SectionProgress } from '@/types/section'
import { buildSectionPrompt, buildSectionEditPrompt } from './section-prompts'
import { parseSection } from './section-parser'
import { serializeSection } from './section-serializer'
import { OpenRouterRequestError } from './openrouter'
import { jsonrepair } from 'jsonrepair'

/**
 * Options for generating a single section
 */
export interface SectionGeneratorOptions {
  /** User's design prompt */
  userPrompt: string
  /** Type of section to generate */
  sectionType: SectionType
  /** Existing section to edit (for edit mode) */
  existingSection?: DesignSection
  /** Other sections for context */
  contextSections?: DesignSection[]
  /** Progress callback for streaming updates */
  onProgress?: (progress: SectionProgress) => void
  /** Chunk callback for streaming content */
  onChunk?: (chunk: { reasoning?: string; content?: string }) => void
  /** Preview callback for partial sections */
  onPreview?: (section: DesignSection) => void
  /** Optional absolute API endpoint override (needed for server-side/edge calls) */
  apiUrl?: string
}

function resolveApiEndpoint(apiUrl?: string): string {
  if (apiUrl && apiUrl.trim()) {
    return apiUrl.trim()
  }

  if (typeof window !== 'undefined') {
    return '/api/generate-design'
  }

  const baseUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL
  if (baseUrl) {
    return new URL('/api/generate-design', baseUrl).toString()
  }

  throw new OpenRouterRequestError(
    'Missing absolute API URL for server-side section generation. Pass apiUrl or set APP_URL.',
    500
  )
}

function extractTextFromUnknown(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }

  if (Array.isArray(value)) {
    return value.map((item) => extractTextFromUnknown(item)).join('')
  }

  if (!value || typeof value !== 'object') {
    return ''
  }

  const record = value as Record<string, unknown>

  if (typeof record.text === 'string') {
    return record.text
  }

  if (typeof record.content === 'string') {
    return record.content
  }

  if (Array.isArray(record.content)) {
    return record.content.map((item) => extractTextFromUnknown(item)).join('')
  }

  if (typeof record.output_text === 'string') {
    return record.output_text
  }

  return ''
}

function extractSsePayload(line: string): string | null {
  const trimmedStart = line.trimStart()
  if (!trimmedStart.startsWith('data:')) {
    return null
  }
  return trimmedStart.slice('data:'.length).trim()
}

function extractSectionChunk(payload: unknown): {
  reasoning?: string
  content?: string
  progress?: number
} {
  if (!payload || typeof payload !== 'object') {
    return {}
  }

  const record = payload as Record<string, unknown>
  const firstChoice =
    Array.isArray(record.choices) && record.choices.length > 0
      ? (record.choices[0] as Record<string, unknown>)
      : null
  const delta =
    firstChoice && firstChoice.delta && typeof firstChoice.delta === 'object'
      ? (firstChoice.delta as Record<string, unknown>)
      : null

  const reasoning = [
    delta?.reasoning,
    delta?.reasoning_content,
    delta?.thinking,
    firstChoice?.reasoning,
    record.reasoning,
  ]
    .map((value) => extractTextFromUnknown(value))
    .join('')

  const content = [
    delta?.content,
    delta?.text,
    firstChoice?.text,
    firstChoice?.message,
    record.content,
  ]
    .map((value) => extractTextFromUnknown(value))
    .join('')

  const chunk: { reasoning?: string; content?: string; progress?: number } = {}

  if (reasoning) {
    chunk.reasoning = reasoning
  }

  if (content) {
    chunk.content = content
  }

  if (typeof record.progress === 'number') {
    chunk.progress = record.progress
  }

  return chunk
}

/**
 * Generates a single design section using OpenRouter API
 * 
 * Process:
 * 1. Build specialized prompt using section-prompts
 * 2. Call OpenRouter API with streaming
 * 3. Parse streaming response and extract section JSON
 * 4. Validate using section-parser
 * 5. Emit progress events via callbacks
 * 6. Handle errors with retry logic (max 2 retries)
 * 7. Use jsonrepair for malformed responses
 * 
 * @param options - Generation options including prompt, section type, and callbacks
 * @returns Promise resolving to validated DesignSection
 * @throws OpenRouterRequestError if generation fails after retries
 */
export async function generateSection(
  options: SectionGeneratorOptions
): Promise<DesignSection> {
  const {
    userPrompt,
    sectionType,
    existingSection,
    contextSections,
    onProgress,
    onChunk,
    onPreview,
    apiUrl
  } = options

  const maxRetries = 2
  let attempt = 0

  while (attempt <= maxRetries) {
    try {
      // Emit progress: generating
      onProgress?.({
        sectionType,
        status: 'generating',
        progress: 0
      })

      // Build specialized prompt
      const prompt = existingSection
        ? buildSectionEditPrompt(
            sectionType,
            userPrompt,
            serializeSection(existingSection),
            {
              userPrompt,
              existingSections: contextSections?.map(s => ({
                sectionType: s.sectionType,
                sectionName: s.sectionName
              }))
            }
          )
        : buildSectionPrompt(sectionType, userPrompt, {
            userPrompt,
            existingSections: contextSections?.map(s => ({
              sectionType: s.sectionType,
              sectionName: s.sectionName
            }))
          })

      // Call OpenRouter API with streaming
      const response = await fetch(resolveApiEndpoint(apiUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, mode: 'full' })
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new OpenRouterRequestError(
          `API request failed: ${errorText}`,
          response.status
        )
      }

      if (!response.body) {
        throw new OpenRouterRequestError('No response body', 500)
      }

      // Parse streaming response
      const section = await parseStreamingResponse(
        response.body,
        sectionType,
        onChunk,
        onProgress,
        onPreview
      )

      // Emit progress: complete
      onProgress?.({
        sectionType,
        status: 'complete',
        progress: 100
      })

      return section
    } catch (error) {
      attempt++

      if (error instanceof OpenRouterRequestError) {
        // Retry on server errors
        if (error.status >= 500 && attempt <= maxRetries) {
          console.warn(
            `[SectionGenerator] Retry ${attempt}/${maxRetries} for ${sectionType} after error:`,
            error.message
          )
          await delay(1000 * attempt)
          continue
        }
      }

      // Max retries reached or client error
      onProgress?.({
        sectionType,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      })

      throw error
    }
  }

  throw new OpenRouterRequestError(
    `Failed to generate ${sectionType} section after ${maxRetries} retries`,
    500
  )
}

/**
 * Parses streaming SSE response from OpenRouter API
 * Accumulates chunks and attempts to parse complete JSON
 */
async function parseStreamingResponse(
  body: ReadableStream<Uint8Array>,
  sectionType: SectionType,
  onChunk?: (chunk: { reasoning?: string; content?: string }) => void,
  onProgress?: (progress: SectionProgress) => void,
  onPreview?: (section: DesignSection) => void
): Promise<DesignSection> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let accumulatedContent = ''

  try {
    while (true) {
      const { done, value } = await reader.read()

      if (done) break

      buffer += decoder.decode(value, { stream: true })

      // Process complete SSE messages
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const data = extractSsePayload(line)
        if (!data || data === '[DONE]') {
          continue
        }

        try {
          const parsed = JSON.parse(data)
          const chunk = extractSectionChunk(parsed)

          if (chunk.reasoning) {
            onChunk?.({ reasoning: chunk.reasoning })
          }

          if (chunk.content) {
            accumulatedContent += chunk.content
            onChunk?.({ content: chunk.content })

            // Try to parse partial JSON for preview
            try {
              const previewSection = parseSection(accumulatedContent)
              onPreview?.(previewSection)
            } catch {
              // Ignore parse errors for partial content
            }
          }

          if (chunk.progress !== undefined) {
            onProgress?.({
              sectionType,
              status: 'generating',
              progress: chunk.progress
            })
          }
        } catch {
          // Ignore malformed SSE data
          console.warn('[SectionGenerator] Failed to parse SSE data:', data)
        }
      }
    }

    const trailingData = extractSsePayload(buffer)
    if (trailingData && trailingData !== '[DONE]') {
      try {
        const parsed = JSON.parse(trailingData)
        const chunk = extractSectionChunk(parsed)
        if (chunk.content) {
          accumulatedContent += chunk.content
          onChunk?.({ content: chunk.content })
        }
      } catch {
        // Ignore trailing malformed SSE chunk.
      }
    }

    // Parse final accumulated content
    if (!accumulatedContent.trim()) {
      throw new Error('No content received from API')
    }

    // Try to parse the complete JSON
    try {
      return parseSection(accumulatedContent)
    } catch (parseError) {
      // Attempt repair with jsonrepair
      console.warn(
        '[SectionGenerator] Initial parse failed, attempting repair:',
        parseError
      )

      try {
        const repaired = jsonrepair(accumulatedContent)
        return parseSection(repaired)
      } catch (repairError) {
        console.error(
          '[SectionGenerator] JSON repair failed:',
          repairError
        )
        throw new Error(
          `Failed to parse section JSON: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`
        )
      }
    }
  } finally {
    reader.releaseLock()
  }
}

/**
 * Generates all sections in order for a complete design
 * 
 * Sections are generated sequentially in this order:
 * 1. header
 * 2. hero
 * 3. primary-content
 * 4. secondary-content
 * 5. footer
 * 
 * If a section fails, continues with remaining sections (graceful degradation)
 * 
 * @param userPrompt - User's design prompt
 * @param onProgress - Optional callback for progress updates
 * @returns Promise resolving to array of generated sections
 */
export async function generateAllSections(
  userPrompt: string,
  onProgress?: (progress: SectionProgress[]) => void,
  apiUrl?: string
): Promise<DesignSection[]> {
  const sectionOrder: SectionType[] = [
    'header',
    'hero',
    'primary-content',
    'secondary-content',
    'footer'
  ]

  const sections: DesignSection[] = []
  const progressMap = new Map<SectionType, SectionProgress>()

  // Initialize progress for all sections
  for (const sectionType of sectionOrder) {
    progressMap.set(sectionType, {
      sectionType,
      status: 'pending',
      progress: 0
    })
  }

  const emitProgress = () => {
    onProgress?.(Array.from(progressMap.values()))
  }

  emitProgress()

  // Generate sections sequentially
  for (const sectionType of sectionOrder) {
    try {
      const section = await generateSection({
        userPrompt,
        sectionType,
        apiUrl,
        contextSections: sections, // Pass previously generated sections for context
        onProgress: (progress) => {
          progressMap.set(sectionType, progress)
          emitProgress()
        }
      })

      sections.push(section)
    } catch (error) {
      // Log error but continue with next section (graceful degradation)
      console.error(
        `[SectionGenerator] Failed to generate ${sectionType} section:`,
        error
      )

      progressMap.set(sectionType, {
        sectionType,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      })

      emitProgress()
    }
  }

  return sections
}

/**
 * Edits an existing section with a new prompt
 * 
 * Process:
 * 1. Load existing section from cache or provided section
 * 2. Build edit prompt with existing section context
 * 3. Generate updated section preserving sectionId
 * 4. Increment version number in metadata
 * 
 * @param sectionId - ID of section to edit
 * @param editPrompt - Edit instructions
 * @param existingSection - The current section to edit
 * @param onProgress - Optional progress callback
 * @returns Promise resolving to updated section
 */
export async function editSection(
  sectionId: string,
  editPrompt: string,
  existingSection: DesignSection,
  onProgress?: (progress: SectionProgress) => void,
  apiUrl?: string
): Promise<DesignSection> {
  // Generate updated section
  const updatedSection = await generateSection({
    userPrompt: editPrompt,
    sectionType: existingSection.sectionType,
    existingSection,
    onProgress,
    apiUrl
  })

  // Preserve sectionId and increment version
  return {
    ...updatedSection,
    sectionId: existingSection.sectionId,
    metadata: {
      ...updatedSection.metadata,
      version: existingSection.metadata.version + 1
    }
  }
}

/**
 * Utility function to delay execution
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
