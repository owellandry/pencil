import { NextResponse } from 'next/server';
import {
  OpenRouterRequestError,
  requestOpenRouterDesignStream,
} from '@/lib/openrouter';
import { generateAllSections, generateSection } from '@/lib/section-generator';
import { SectionType, SectionProgress } from '@/types/section';
import { compose } from '@/lib/design-composer';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

interface GenerateRequest {
  prompt?: string;
  mode?: 'full' | 'sections';
  targetSection?: SectionType;
}

export async function POST(request: Request) {
  let body: GenerateRequest;

  try {
    body = (await request.json()) as GenerateRequest;
  } catch {
    return NextResponse.json(
      { error: 'Request body must be valid JSON' },
      { status: 400 }
    );
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';

  if (!prompt) {
    return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
  }

  const mode = body.mode || 'full'; // Default to full-design generation
  const upstreamApiUrl = new URL('/api/generate-design', request.url).toString();

  // Backward compatibility: full-design mode
  if (mode === 'full') {
    try {
      const stream = await requestOpenRouterDesignStream(prompt);
      
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'Connection': 'keep-alive',
        },
      });
    } catch (error) {
      if (error instanceof OpenRouterRequestError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }

      console.error('[API] Unexpected error while generating design:', error);
      return NextResponse.json(
        { error: 'Internal server error while generating the design' },
        { status: 500 }
      );
    }
  }

  // Section-based generation mode
  try {
    const encoder = new TextEncoder();
    
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Handle single section edit
          if (body.targetSection) {
            const section = await generateSection({
              userPrompt: prompt,
              sectionType: body.targetSection,
              apiUrl: upstreamApiUrl,
              onProgress: (progress: SectionProgress) => {
                const event = `data: ${JSON.stringify({
                  type: 'section-progress',
                  sectionType: progress.sectionType,
                  status: progress.status,
                  progress: progress.progress,
                  error: progress.error,
                })}\n\n`;
                controller.enqueue(encoder.encode(event));
              },
              onChunk: (chunk: { reasoning?: string; content?: string }) => {
                if (chunk.content) {
                  const event = `data: ${JSON.stringify({
                    type: 'content',
                    content: chunk.content,
                  })}\n\n`;
                  controller.enqueue(encoder.encode(event));
                }
              },
            });

            // Emit section complete event
            const completeEvent = `data: ${JSON.stringify({
              type: 'section-complete',
              section: {
                sectionId: section.sectionId,
                sectionType: section.sectionType,
                sectionName: section.sectionName,
                metadata: section.metadata,
              },
            })}\n\n`;
            controller.enqueue(encoder.encode(completeEvent));

            // Emit final section data
            const finalEvent = `data: ${JSON.stringify({
              type: 'design-complete',
              section,
            })}\n\n`;
            controller.enqueue(encoder.encode(finalEvent));
          } else {
            // Generate all sections
            const progressMap = new Map<SectionType, SectionProgress>();
            
            const sections = await generateAllSections(
              prompt,
              (progressArray: SectionProgress[]) => {
                // Update progress map
                for (const progress of progressArray) {
                  progressMap.set(progress.sectionType, progress);
                  
                  // Emit progress event
                  const event = `data: ${JSON.stringify({
                    type: 'section-progress',
                    sectionType: progress.sectionType,
                    status: progress.status,
                    progress: progress.progress,
                    error: progress.error,
                  })}\n\n`;
                  controller.enqueue(encoder.encode(event));
                }
              },
              upstreamApiUrl
            );

            // Emit section complete events
            for (const section of sections) {
              const completeEvent = `data: ${JSON.stringify({
                type: 'section-complete',
                section: {
                  sectionId: section.sectionId,
                  sectionType: section.sectionType,
                  sectionName: section.sectionName,
                  metadata: section.metadata,
                },
              })}\n\n`;
              controller.enqueue(encoder.encode(completeEvent));
            }

            // Compose final design
            const composedDesign = compose({
              sections,
              allowMissingSections: true,
              generatePlaceholders: false,
            });

            // Emit final design
            const finalEvent = `data: ${JSON.stringify({
              type: 'design-complete',
              design: composedDesign,
            })}\n\n`;
            controller.enqueue(encoder.encode(finalEvent));
          }

          // Send done signal
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch (error) {
          console.error('[API] Error in section generation:', error);
          
          const errorEvent = `data: ${JSON.stringify({
            type: 'error',
            error: error instanceof Error ? error.message : 'Unknown error',
          })}\n\n`;
          controller.enqueue(encoder.encode(errorEvent));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    if (error instanceof OpenRouterRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error('[API] Unexpected error while generating design:', error);
    return NextResponse.json(
      { error: 'Internal server error while generating the design' },
      { status: 500 }
    );
  }
}
