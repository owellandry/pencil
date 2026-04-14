import { NextResponse } from 'next/server';
import {
  OpenRouterRequestError,
  requestOpenRouterDesignStream,
} from '@/lib/openrouter';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: { prompt?: string };

  try {
    body = (await request.json()) as { prompt?: string };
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
