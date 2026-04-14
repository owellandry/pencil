import type { DesignNode } from '../types/design';
import { jsonrepair } from 'jsonrepair';

const BACKEND_URL = '/api/generate-design';
const FRONTEND_TIMEOUT_MS = 130_000;
const VALID_NODE_TYPES = new Set(['container', 'text', 'button', 'image', 'icon']);
const NODE_TYPE_LABEL: Record<DesignNode['type'], string> = {
  container: 'Frame',
  text: 'Text',
  button: 'Button',
  image: 'Image',
  icon: 'Icon',
};

function sanitizeModelResponse(content: string): string {
  return content.replace(/```json/gi, '').replace(/```/g, '').trim();
}

function normalizeQuotes(text: string): string {
  return text
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/^\uFEFF/, '');
}

function removeTrailingCommas(text: string): string {
  return text.replace(/,\s*([}\]])/g, '$1');
}

function quoteUnquotedKeys(text: string): string {
  return text.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_-]*)(\s*:)/g, '$1"$2"$3');
}

function convertSingleQuotedStrings(text: string): string {
  return text.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, value: string) => {
    const escaped = value.replace(/"/g, '\\"');
    return `"${escaped}"`;
  });
}

function buildJsonCandidates(input: string): string[] {
  const normalized = normalizeQuotes(input);
  const candidates = [
    normalized,
    removeTrailingCommas(normalized),
    quoteUnquotedKeys(removeTrailingCommas(normalized)),
    removeTrailingCommas(convertSingleQuotedStrings(quoteUnquotedKeys(normalized))),
  ];

  return Array.from(new Set(candidates.map((candidate) => candidate.trim()).filter(Boolean)));
}

function tryParseJsonCandidates(input: string): unknown {
  const candidates = buildJsonCandidates(input);
  let lastError: unknown = null;

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch (error) {
      lastError = error;

      try {
        const repaired = jsonrepair(candidate);
        return JSON.parse(repaired) as unknown;
      } catch (repairError) {
        lastError = repairError;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Unable to parse JSON');
}

function extractFirstJsonObject(text: string): string | null {
  const start = text.indexOf('{');

  if (start === -1) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let isEscaped = false;

  for (let index = start; index < text.length; index += 1) {
    const char = text[index];

    if (isEscaped) {
      isEscaped = false;
      continue;
    }

    if (char === '\\' && inString) {
      isEscaped = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (inString) {
      continue;
    }

    if (char === '{') {
      depth += 1;
      continue;
    }

    if (char === '}') {
      depth -= 1;

      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }

  return null;
}

function isDesignNode(value: unknown): value is DesignNode {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const node = value as Record<string, unknown>;

  if (typeof node.type !== 'string' || !VALID_NODE_TYPES.has(node.type)) {
    return false;
  }

  if ('id' in node && node.id !== undefined && typeof node.id !== 'string') {
    return false;
  }

  if ('name' in node && node.name !== undefined && typeof node.name !== 'string') {
    return false;
  }

  if ('children' in node && node.children !== undefined) {
    if (!Array.isArray(node.children)) {
      return false;
    }

    if (!node.children.every(isDesignNode)) {
      return false;
    }
  }

  return true;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function buildNodeName(node: DesignNode, siblingIndex: number): string {
  if (typeof node.name === 'string' && node.name.trim()) {
    return node.name.trim();
  }

  if (node.type === 'text' && typeof node.content === 'string' && node.content.trim()) {
    return node.content.trim().slice(0, 40);
  }

  if (node.type === 'button' && typeof node.content === 'string' && node.content.trim()) {
    return `Button - ${node.content.trim().slice(0, 30)}`;
  }

  if (node.type === 'image') {
    return 'Image Block';
  }

  return `${NODE_TYPE_LABEL[node.type]} ${siblingIndex + 1}`;
}

function normalizeDesignNode(node: DesignNode, path: string[] = []): DesignNode {
  const siblingIndex = path.length === 0 ? 0 : Number(path[path.length - 1]) || 0;
  const nodeName = buildNodeName(node, siblingIndex);
  const baseId = typeof node.id === 'string' && node.id.trim() ? node.id.trim() : slugify(nodeName);
  const pathSuffix =
    path.length > 0 ? `-${path.map((segment) => Number(segment) + 1).join('-')}` : '';
  const fallbackId = `node${pathSuffix || '-1'}`;

  const normalizedChildren = Array.isArray(node.children)
    ? node.children.map((child, childIndex) =>
        normalizeDesignNode(child, [...path, String(childIndex)])
      )
    : undefined;

  return {
    ...node,
    id: `${slugify(baseId) || fallbackId}${pathSuffix}`,
    name: nodeName,
    children: normalizedChildren,
  };
}

function parseDesignNode(content: string): DesignNode {
  const sanitizedContent = sanitizeModelResponse(content);
  const jsonFragment = extractFirstJsonObject(sanitizedContent);
  const source = jsonFragment || sanitizedContent;

  try {
    const parsed = tryParseJsonCandidates(source);

    if (!isDesignNode(parsed)) {
      throw new Error('The AI returned JSON, but it does not match the expected design schema.');
    }

    return normalizeDesignNode(parsed);
  } catch (error) {
    console.warn('[Frontend] Failed to parse AI design JSON:', String(error));
    throw new Error(
      'The AI response was not valid JSON. Please try again or rephrase the prompt.'
    );
  }
}

function extractBackendError(responseText: string): string {
  try {
    const payload = JSON.parse(responseText) as { error?: string };

    if (payload.error?.trim()) {
      return payload.error.trim();
    }
  } catch {
    // Ignore JSON parse failures here and fall back to raw text.
  }

  return responseText.trim() || 'Unknown backend error';
}

function getFallbackDesign(message: string): DesignNode {
  return normalizeDesignNode({
    id: 'fallback-root',
    name: 'Fallback Canvas',
    type: 'container',
    className:
      'flex flex-col items-center justify-center p-8 bg-brand-light min-h-[400px] w-full rounded-2xl shadow-xl border border-brand-mid/20',
    children: [
      {
        id: 'fallback-title',
        name: 'Fallback Title',
        type: 'text',
        className:
          'text-4xl md:text-5xl font-serif font-bold text-brand-dark mb-4 text-center',
        content: 'Connection Problem',
      },
      {
        id: 'fallback-copy',
        name: 'Fallback Description',
        type: 'text',
        className:
          'text-lg text-brand-mid mb-8 font-sans max-w-md text-center',
        content: message,
      },
      {
        id: 'fallback-button',
        name: 'Retry Button',
        type: 'button',
        className:
          'px-8 py-3 bg-brand-orange text-brand-light font-medium rounded-full hover:opacity-90 transition-opacity shadow-md flex items-center gap-2',
        content: 'Try Again',
        children: [
          {
            id: 'fallback-button-icon',
            name: 'Retry Icon',
            type: 'icon',
            iconName: 'RefreshCw',
            className: 'w-4 h-4',
          },
        ],
      },
    ],
  });
}

export async function generateDesignFromPrompt(userPrompt: string): Promise<DesignNode> {
  console.log('[Frontend] Starting design request for prompt:', userPrompt);

  const controller = new AbortController();
  let didTimeout = false;

  const timeoutId = setTimeout(() => {
    didTimeout = true;
    console.warn(
      `[Frontend] Timeout detected after ${FRONTEND_TIMEOUT_MS / 1000}s while waiting for the backend`
    );
    controller.abort();
  }, FRONTEND_TIMEOUT_MS);

  try {
    console.log('[Frontend] Sending fetch to /api/generate-design...');
    const startTime = performance.now();

    const response = await fetch(BACKEND_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt: userPrompt }),
    });

    const endTime = performance.now();
    const responseText = await response.text();

    console.log(
      `[Frontend] Backend responded in ${((endTime - startTime) / 1000).toFixed(2)}s`
    );
    console.log(`[Frontend] Status code: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const backendError = extractBackendError(responseText);
      console.error(
        `[Frontend] Backend returned an error: ${response.status} - ${backendError}`
      );
      throw new Error(backendError);
    }

    const data = JSON.parse(responseText) as { content?: string; model?: string };

    if (!data.content?.trim()) {
      console.error('[Frontend] Unexpected backend payload:', data);
      throw new Error('The backend did not return any design content.');
    }

    console.log(
      '[Frontend] Raw AI content preview:',
      `${data.content.slice(0, 120)}${data.content.length > 120 ? '...' : ''}`
    );

    const parsedJson = parseDesignNode(data.content);
    console.log('[Frontend] Design JSON parsed successfully:', parsedJson);
    return parsedJson;
  } catch (error) {
    console.error('[Frontend] Request or parsing exception:', error);

    if (error instanceof Error && error.name === 'AbortError' && didTimeout) {
      return getFallbackDesign(
        'The AI request took too long to finish. Please try again in a moment.'
      );
    }

    if (error instanceof TypeError) {
      return getFallbackDesign(
        "We couldn't reach the AI server. Please verify that the backend is running."
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
