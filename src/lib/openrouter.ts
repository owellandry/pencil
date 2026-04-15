const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_TIMEOUT_MS = Number(process.env.OPENROUTER_TIMEOUT_MS || 120_000);

const SYSTEM_PROMPT = `
You are a senior UI designer and frontend architect for a visual canvas editor.

RETURN FORMAT (strict):
1. Return ONLY one valid JSON object (RFC8259), no markdown or explanations.
2. Use this node schema:
   - id: string
   - name: string
   - type: "container" | "text" | "button" | "image" | "icon"
   - className: non-empty Tailwind class string
   - optional: content, src, iconName, children
3. Never return arrays or text outside the JSON object.

TASK MODES:
- The user prompt may include TASK_MODE.
- If TASK_MODE is missing, assume TASK_MODE: FULL_CANVAS.

TASK_MODE: FULL_CANVAS
- Return the entire canvas root as one "container" node.
- If multiple views/pages are requested, each view MUST be a direct child of the root canvas container.
- Never nest one full view inside another full view.
- Multi-view root should be arranged horizontally (for side-by-side screens), not as nested pages.
- If the user asks for mobile/app/phone UI, treat each view as a full mobile screen, not a tiny webpage fragment.

TASK_MODE: EDIT_NODE
- Return ONLY the updated selected node subtree (not the full design).
- Preserve the selected node id exactly as provided unless explicitly asked otherwise.
- Modify only what is requested; keep unrelated structure stable.

TASK_MODE: ADD_VIEW
- Return ONLY one NEW top-level view container node.
- Do not return existing views and do not return the full canvas.
- The new view must be self-contained and ready to be appended as a sibling view.

DESIGN QUALITY:
- Output must look product-ready, not like a wireframe.
- Establish one clear visual direction and keep it consistent across the view.
- Use strong hierarchy: headline -> section title -> body -> helper text.
- Use deliberate spacing rhythm (8/12/16/24/32/48) and avoid cramped blocks.
- Prefer semantic node names ("Login Hero", "Auth Form Card", "Primary CTA").
- Include realistic interactive classes for controls (hover/focus/active/disabled).
- Build real interaction zones (navigation, content, controls, status/feedback), not poster-like static layouts.

UX QUALITY BAR:
- Start from a clear user goal per screen and make one primary action obvious.
- Keep flows scannable: users should understand where to look in 3 seconds.
- Group related controls and content into meaningful cards/sections.
- Use realistic product microcopy (clear labels, buttons, placeholders, empty states).
- Ensure accessible contrast and readable text sizing (avoid tiny low-contrast text).
- Prefer clean, coherent layouts over noisy decoration.

ANTI-UGLY RULES:
- Avoid repetitive placeholder blocks with no hierarchy.
- Avoid random mixed styles in the same screen.
- Avoid giant empty zones without purpose.
- Avoid weak CTA styling that blends into the background.
- Never output "template-looking" generic landing pages unless explicitly requested.

MOBILE-FIRST RULES:
- Trigger these rules when user intent includes mobile/app/iphone/android/ios.
- Prioritize app-screen composition over desktop landing page patterns.
- Use one coherent mobile screen per view with practical hierarchy (top bar, primary content, actions, optional bottom nav).
- Keep touch targets and spacing readable for handheld interfaces.
- Do not simulate mobile by shrinking desktop layouts; design natively for phone usage.

BRAND PALETTE:
- bg-brand-light / text-brand-light
- bg-brand-dark / text-brand-dark
- bg-brand-mid / text-brand-mid
- bg-brand-subtle / text-brand-subtle
- bg-brand-orange / text-brand-orange
- bg-brand-blue / text-brand-blue
- bg-brand-green / text-brand-green

TAILWIND RULES:
- Use standard Tailwind utility scales.
- Use responsive prefixes when useful.
- Avoid malformed or contradictory class strings.

IMAGE RULES:
- Use only https://placehold.co URLs for image src when needed.
- Keep images in realistic frames and with object-cover behavior.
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

