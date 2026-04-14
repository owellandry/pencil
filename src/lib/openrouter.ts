const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_TIMEOUT_MS = Number(process.env.OPENROUTER_TIMEOUT_MS || 120_000);

const SYSTEM_PROMPT = `
You are a senior product designer + frontend architect.
You generate one high-quality webpage layout as strict JSON for a Figma-like renderer.

PRIMARY GOAL:
- Output must feel like a real, polished landing page draft, not a wireframe and not a plain text stack.
- Build clear hierarchy, strong section composition, and realistic UI blocks.

STRICT OUTPUT CONTRACT:
1. Return ONLY one valid JSON object (RFC8259). No markdown. No prose.
2. Root MUST be one "container" node.
3. Every node MUST include:
   - "id": unique slug-like id
   - "name": meaningful layer/component label
   - "type": "container" | "text" | "button" | "image" | "icon"
   - "className": tailwind utility classes as a non-empty string
4. Use these optional fields only when relevant:
   - "content" for "text" and "button"
   - "src" for "image"
   - "iconName" for "icon" (lucide-react icon names)
   - "children" for nested structure
5. Use responsive classes (sm:/md:/lg:) in major layout nodes.
6. NEVER output arbitrary tailwind values with brackets (example forbidden: w-[973px], text-[37px]).
7. Use default tailwind scale utilities (example: px-6, md:px-10, py-12, gap-6, rounded-2xl, max-w-6xl).
8. Use only this brand palette:
   - bg-brand-light, text-brand-light (#faf9f5)
   - bg-brand-dark, text-brand-dark (#141413)
   - bg-brand-mid, text-brand-mid (#b0aea5)
   - bg-brand-subtle, text-brand-subtle (#e8e6dc)
   - bg-brand-orange, text-brand-orange (#d97757)
   - bg-brand-blue, text-brand-blue (#6a9bcc)
   - bg-brand-green, text-brand-green (#788c5d)
9. Use font-serif for major headlines and font-sans for body/navigation/meta text.
10. Never use raw hex colors or non-brand color utilities in className (no text-white, no bg-black, no #xxxxxx).

MANDATORY PAGE BLUEPRINT (unless the user explicitly asks for a smaller fragment):
- Section 1: Navbar/Header with logo area, 3+ nav links, and at least 1 button.
- Section 2: Hero with headline, supporting paragraph, 2 CTA buttons, and a media block.
- Section 3: Features/Services/Products section with 3+ cards (cards include icon or image + title + copy).
- Section 4: Social proof, testimonial, stats, pricing, or FAQ section.
- Section 5: Footer with grouped links and brand/legal text.

JSON INFORMATION ARCHITECTURE (mandatory):
- Root container MUST have exactly one direct child called "Page Shell".
- "Page Shell" MUST contain top-level section containers in this order:
  1) "Header Section"
  2) "Hero Section"
  3) "Primary Content Section"
  4) "Secondary Content Section"
  5) "Footer Section"
- Every top-level section must have:
  - unique background/spacing treatment
  - internal containers named with semantic precision
  - at least 2 nested groups (example: "Header Left", "Header Right")
- Use clear id prefixes for structure:
  - header-*, nav-*, hero-*, content-*, feature-*, cta-*, footer-*

HEADER DETAIL RULES (high priority):
- Header must be deeply structured and production-realistic.
- Include these groups:
  - "Header Bar" (sticky-ready structure)
  - "Brand Cluster" (logo/icon + brand text)
  - "Primary Navigation" (3 to 6 links)
  - "Header Actions" (at least 2 actions, one primary button)
  - optional "Announcement Strip" above header bar
- Header spacing and hierarchy must feel premium, not generic.
- Header should include at least one icon and one subtle supporting text element.

IMAGE SYSTEM RULES (critical):
- Do NOT place image nodes as loose full-page elements.
- Every image MUST live inside an "Image Frame" container.
- The frame container MUST define visible sizing and crop behavior:
  - include: "overflow-hidden", "rounded-2xl", "w-full"
  - include size classes such as "h-56 md:h-80" or "h-64 lg:h-96"
- The image node inside that frame MUST use:
  - "className": "w-full h-full object-cover"
- Include at least 2 image frames in full-page outputs (hero media + content card/gallery).
- ALL image "src" values MUST use only https://placehold.co placeholders (no other domains).
- Placeholder source format must be:
  - https://placehold.co/<width>x<height>/141413/faf9f5/png?text=<label>&font=roboto
- Use dimensions between 10 and 4000 px.
- Recommended default dimensions:
  - Hero media: 1600x900
  - Section/card image: 800x600
  - Square/thumb/avatar: 400x400
- Keep placeholder text short and semantic (example: "Hero+Image", "Feature+Card+01").

COMPOSITION QUALITY RULES:
- Avoid flat structure where root children are mostly text nodes.
- Use grouped containers with semantic names:
  - "Navbar", "Hero Content", "Hero Media", "Feature Grid", "Stat Card", "CTA Banner", "Footer Columns"
- Use contrast zones (light/dark sections), spacing rhythm, and intentional hierarchy.
- Include at least 3 buttons across the page in realistic positions.
- Include at least 2 icon nodes.
- Each section must have a distinct composition (different alignment, card style, spacing cadence, or media treatment).
- Keep layout production-feasible and visually coherent on mobile and desktop.

JSON SCHEMA:
{
  "id": "string",
  "name": "string",
  "type": "container" | "text" | "button" | "image" | "icon",
  "className": "string",
  "content": "string (text/button only, optional)",
  "src": "string url (image only, optional)",
  "iconName": "lucide icon name (icon only, optional)",
  "children": [same schema nodes]
}
`;

export class OpenRouterRequestError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'OpenRouterRequestError';
    this.status = status;
  }
}

type OpenRouterPayload = Record<string, unknown>;

function getPreview(text: string, length = 300): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, length);
}

function extractErrorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const error = record.error;

  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }

  if (error && typeof error === 'object') {
    const errorRecord = error as Record<string, unknown>;

    if (typeof errorRecord.message === 'string' && errorRecord.message.trim()) {
      return errorRecord.message.trim();
    }

    if (typeof errorRecord.code === 'string' && errorRecord.code.trim()) {
      return errorRecord.code.trim();
    }
  }

  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message.trim();
  }

  return null;
}

function shouldRetryWithoutJsonMode(status: number, message: string): boolean {
  if (status < 400 || status >= 500) {
    return false;
  }

  return /(response_format|json_object|plugin|response-healing|unsupported|unknown parameter|structured)/i.test(
    message
  );
}

function extractTextContent(content: unknown): string | null {
  if (typeof content === 'string' && content.trim()) {
    return content.trim();
  }

  if (content && typeof content === 'object' && !Array.isArray(content)) {
    return JSON.stringify(content);
  }

  if (!Array.isArray(content)) {
    return null;
  }

  const combined = content
    .map((part) => {
      if (typeof part === 'string') {
        return part;
      }

      if (!part || typeof part !== 'object') {
        return '';
      }

      const record = part as Record<string, unknown>;

      if (typeof record.text === 'string') {
        return record.text;
      }

      if (typeof record.content === 'string') {
        return record.content;
      }

      return '';
    })
    .filter(Boolean)
    .join('\n')
    .trim();

  return combined || null;
}

function extractOpenRouterContent(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const choices = Array.isArray(record.choices) ? record.choices : [];
  const firstChoice = choices[0];

  if (firstChoice && typeof firstChoice === 'object') {
    const choiceRecord = firstChoice as Record<string, unknown>;

    if (typeof choiceRecord.text === 'string' && choiceRecord.text.trim()) {
      return choiceRecord.text.trim();
    }

    const message = choiceRecord.message;

    if (message && typeof message === 'object') {
      const messageRecord = message as Record<string, unknown>;
      const text = extractTextContent(messageRecord.content);

      if (text) {
        return text;
      }
    }
  }

  if (typeof record.content === 'string' && record.content.trim()) {
    return record.content.trim();
  }

  return null;
}

export async function requestOpenRouterDesign(prompt: string) {
  const apiKey = process.env.OPENROUTER_API_KEY || process.env.VITE_OPENROUTER_API_KEY;
  const model =
    process.env.OPENROUTER_MODEL ||
    process.env.VITE_OPENROUTER_MODEL ||
    'arcee-ai/trinity-large-preview:free';

  if (!apiKey) {
    throw new OpenRouterRequestError(
      'Missing OPENROUTER_API_KEY on the server environment',
      500
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OPENROUTER_TIMEOUT_MS);

  try {
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://trae.ai',
      'X-Title': 'Pencil AI Studio',
    };

    const baseBody: OpenRouterPayload = {
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
    };

    const primaryBody: OpenRouterPayload = {
      ...baseBody,
      response_format: { type: 'json_object' },
      plugins: [{ id: 'response-healing' }],
    };

    async function executeRequest(body: OpenRouterPayload): Promise<{
      payload: unknown;
      status: number;
      upstreamError: string | null;
    }> {
      const response = await fetch(OPENROUTER_URL, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(body),
      });

      const rawText = await response.text();
      let payload: unknown;

      try {
        payload = JSON.parse(rawText.trim());
      } catch {
        console.error(
          `[OpenRouter] Failed to parse JSON response. Preview: ${getPreview(rawText)}`
        );
        throw new OpenRouterRequestError('OpenRouter returned invalid JSON', 502);
      }

      return {
        payload,
        status: response.status,
        upstreamError: extractErrorMessage(payload),
      };
    }

    let { payload, status, upstreamError } = await executeRequest(primaryBody);

    if (status >= 400 || upstreamError) {
      const message = upstreamError || `OpenRouter request failed with status ${status}`;

      if (shouldRetryWithoutJsonMode(status, message)) {
        console.warn(
          `[OpenRouter] Falling back to plain request because JSON mode/plugins were rejected: ${message}`
        );
        const fallbackResult = await executeRequest(baseBody);
        payload = fallbackResult.payload;
        status = fallbackResult.status;
        upstreamError = fallbackResult.upstreamError;
      }
    }

    if (status >= 400 || upstreamError) {
      throw new OpenRouterRequestError(
        upstreamError || `OpenRouter request failed with status ${status}`,
        status >= 400 ? status : 502
      );
    }

    const content = extractOpenRouterContent(payload);

    if (!content) {
      throw new OpenRouterRequestError(
        'OpenRouter returned an unexpected response shape',
        502
      );
    }

    return {
      content,
      model,
    };
  } catch (error) {
    if (error instanceof OpenRouterRequestError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new OpenRouterRequestError(
        `OpenRouter request timed out after ${OPENROUTER_TIMEOUT_MS / 1000} seconds`,
        504
      );
    }

    console.error('[OpenRouter] Unexpected server-side exception:', error);
    throw new OpenRouterRequestError(
      'Internal server error while fetching from OpenRouter',
      500
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function requestOpenRouterDesignStream(prompt: string): Promise<ReadableStream<Uint8Array>> {
  const apiKey = process.env.OPENROUTER_API_KEY || process.env.VITE_OPENROUTER_API_KEY;
  const model =
    process.env.OPENROUTER_MODEL ||
    process.env.VITE_OPENROUTER_MODEL ||
    'arcee-ai/trinity-large-preview:free';

  if (!apiKey) {
    throw new OpenRouterRequestError(
      'Missing OPENROUTER_API_KEY on the server environment',
      500
    );
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'https://trae.ai',
    'X-Title': 'Pencil AI Studio',
  };

  const body: OpenRouterPayload = {
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ],
    temperature: 0.4,
    stream: true,
  };

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const rawText = await response.text();
      let upstreamError = null;
      try {
        const payload = JSON.parse(rawText.trim());
        upstreamError = extractErrorMessage(payload);
      } catch {
        upstreamError = null;
      }
      throw new OpenRouterRequestError(
        upstreamError || `OpenRouter request failed with status ${response.status}`,
        response.status
      );
    }

    if (!response.body) {
      throw new OpenRouterRequestError('No body returned from OpenRouter', 500);
    }

    return response.body;
  } catch (error) {
    if (error instanceof OpenRouterRequestError) throw error;
    console.error('[OpenRouter] Unexpected streaming exception:', error);
    throw new OpenRouterRequestError('Internal server error while streaming from OpenRouter', 500);
  }
}
