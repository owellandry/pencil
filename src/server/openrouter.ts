import type { DesignNode } from '../types/design';
import { jsonrepair } from 'jsonrepair';

const BACKEND_URL = '/api/generate-design';
const FRONTEND_TIMEOUT_MS = 130_000;
const FRONTEND_FIRST_CHUNK_TIMEOUT_MS = Number(
  process.env.FRONTEND_FIRST_CHUNK_TIMEOUT_MS || FRONTEND_TIMEOUT_MS
);
const PREVIEW_EMIT_INTERVAL_MS = 350;
const PREVIEW_MIN_CONTENT_LENGTH = 180;
const PLACEHOLDER_BASE_URL = 'https://placehold.co';
const PLACEHOLDER_BG = '141413';
const PLACEHOLDER_FG = 'faf9f5';
const VALID_NODE_TYPES = new Set(['container', 'text', 'button', 'image', 'icon']);
const NODE_TYPE_LABEL: Record<DesignNode['type'], string> = {
  container: 'Frame',
  text: 'Text',
  button: 'Button',
  image: 'Image',
  icon: 'Icon',
};
const NODE_TYPE_ALIASES: Record<string, DesignNode['type']> = {
  container: 'container',
  frame: 'container',
  div: 'container',
  section: 'container',
  view: 'container',
  layout: 'container',
  group: 'container',
  text: 'text',
  heading: 'text',
  paragraph: 'text',
  label: 'text',
  title: 'text',
  button: 'button',
  cta: 'button',
  image: 'image',
  img: 'image',
  photo: 'image',
  picture: 'image',
  icon: 'icon',
};
const MOBILE_PROMPT_PATTERN =
  /\b(mobile|movil|celular|telefono|phone|iphone|android|ios|app|aplicacion)\b/i;

interface NormalizeDesignOptions {
  preserveProvidedIds?: boolean;
  wrapImageChildren?: boolean;
  includeCanvasRootStyling?: boolean;
  forcedRootId?: string;
}

interface StreamChunk {
  reasoning?: string;
  content?: string;
}

function extractTextFromUnknown(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => extractTextFromUnknown(item)).join('');
  }

  if (!value || typeof value !== 'object') {
    return '';
  }

  const record = value as Record<string, unknown>;

  if (typeof record.text === 'string') {
    return record.text;
  }

  if (typeof record.content === 'string') {
    return record.content;
  }

  if (Array.isArray(record.content)) {
    return record.content.map((item) => extractTextFromUnknown(item)).join('');
  }

  if (typeof record.output_text === 'string') {
    return record.output_text;
  }

  return '';
}

function extractChunkFromSsePayload(payload: unknown): StreamChunk {
  if (!payload || typeof payload !== 'object') {
    return {};
  }

  const record = payload as Record<string, unknown>;
  const firstChoice =
    Array.isArray(record.choices) && record.choices.length > 0
      ? (record.choices[0] as Record<string, unknown>)
      : null;
  const delta =
    firstChoice && firstChoice.delta && typeof firstChoice.delta === 'object'
      ? (firstChoice.delta as Record<string, unknown>)
      : null;

  const reasoning = [
    delta?.reasoning,
    delta?.reasoning_content,
    delta?.thinking,
    firstChoice?.reasoning,
    record.reasoning,
  ]
    .map((value) => extractTextFromUnknown(value))
    .join('');

  const content = [
    delta?.content,
    delta?.text,
    firstChoice?.text,
    firstChoice?.message,
    record.content,
  ]
    .map((value) => extractTextFromUnknown(value))
    .join('');

  const chunk: StreamChunk = {};
  if (reasoning) {
    chunk.reasoning = reasoning;
  }
  if (content) {
    chunk.content = content;
  }

  return chunk;
}

function extractDataPayloadFromSseLine(line: string): string | null {
  const trimmedStart = line.trimStart();
  if (!trimmedStart.startsWith('data:')) {
    return null;
  }

  return trimmedStart.slice('data:'.length).trim();
}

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

function mapNodeType(input: unknown): DesignNode['type'] | null {
  if (typeof input !== 'string') {
    return null;
  }

  const normalized = input.trim().toLowerCase();
  return NODE_TYPE_ALIASES[normalized] ?? null;
}

function toRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function toStringOrUndefined(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed || undefined;
}

function coerceToDesignNode(value: unknown, depth = 0): DesignNode | null {
  if (depth > 14) {
    return null;
  }

  const record = toRecord(value);
  if (!record) {
    return null;
  }

  const directType =
    mapNodeType(record.type) ??
    mapNodeType(record.nodeType) ??
    mapNodeType(record.kind) ??
    mapNodeType(record.elementType) ??
    mapNodeType(record.componentType);

  if (!directType) {
    const wrapperKeys = ['rootNode', 'root', 'node', 'design', 'canvas', 'page', 'data'];
    for (const key of wrapperKeys) {
      if (key in record) {
        const unwrapped = coerceToDesignNode(record[key], depth + 1);
        if (unwrapped) {
          return unwrapped;
        }
      }
    }
  }

  let inferredType = directType;
  if (!inferredType) {
    const hasStructuredChildren =
      Array.isArray(record.children) ||
      Array.isArray(record.sections) ||
      Array.isArray(record.items) ||
      Array.isArray(record.nodes);
    if (hasStructuredChildren) {
      inferredType = 'container';
    } else {
      return null;
    }
  }

  let rawChildren: unknown[] = [];
  if (Array.isArray(record.children)) {
    rawChildren = record.children;
  } else if (Array.isArray(record.sections)) {
    rawChildren = record.sections.map((section) => {
      const sectionRecord = toRecord(section);
      if (sectionRecord?.rootNode) {
        return sectionRecord.rootNode;
      }
      return section;
    });
  } else if (Array.isArray(record.items)) {
    rawChildren = record.items;
  } else if (Array.isArray(record.nodes)) {
    rawChildren = record.nodes;
  } else if (record.child) {
    rawChildren = [record.child];
  }

  const children = rawChildren
    .map((child) => coerceToDesignNode(child, depth + 1))
    .filter((child): child is DesignNode => Boolean(child));

  const contentCandidate =
    toStringOrUndefined(record.content) ??
    toStringOrUndefined(record.text) ??
    toStringOrUndefined(record.label) ??
    toStringOrUndefined(record.title);

  const node: DesignNode = {
    type: inferredType,
    id: toStringOrUndefined(record.id),
    name: toStringOrUndefined(record.name) ?? toStringOrUndefined(record.label),
    className:
      toStringOrUndefined(record.className) ??
      toStringOrUndefined(record.class) ??
      toStringOrUndefined(record.classname),
    content: inferredType === 'text' || inferredType === 'button' ? contentCandidate : undefined,
    src:
      inferredType === 'image'
        ? toStringOrUndefined(record.src) ?? toStringOrUndefined(record.url)
        : undefined,
    iconName:
      inferredType === 'icon'
        ? toStringOrUndefined(record.iconName) ?? toStringOrUndefined(record.icon)
        : undefined,
    children: children.length > 0 ? children : undefined,
  };

  return node;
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

function splitClassName(className?: string): string[] {
  if (!className?.trim()) {
    return [];
  }

  return className
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function mergeClassNames(...classNames: Array<string | undefined>): string | undefined {
  const merged: string[] = [];
  const seen = new Set<string>();

  for (const className of classNames) {
    for (const token of splitClassName(className)) {
      if (seen.has(token)) {
        continue;
      }

      seen.add(token);
      merged.push(token);
    }
  }

  return merged.length > 0 ? merged.join(' ') : undefined;
}

function hasClassPattern(className: string | undefined, pattern: RegExp): boolean {
  if (!className) {
    return false;
  }

  return pattern.test(className);
}

function stripClassTokens(className: string | undefined, pattern: RegExp): string | undefined {
  if (!className) {
    return className;
  }

  return className
    .replace(pattern, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isMobilePrompt(prompt: string): boolean {
  return MOBILE_PROMPT_PATTERN.test(prompt);
}

function looksLikeMobileNode(node: DesignNode): boolean {
  const signal = `${node.id || ''} ${node.name || ''} ${node.className || ''}`.toLowerCase();
  return /\b(mobile|movil|phone|iphone|android|ios|app|screen)\b/.test(signal);
}

function isLikelyViewDeck(node: DesignNode): boolean {
  if (node.type !== 'container' || !Array.isArray(node.children) || node.children.length < 2) {
    return false;
  }

  const allContainers = node.children.every((child) => child.type === 'container');
  if (!allContainers) {
    return false;
  }

  const signal = `${node.id || ''} ${node.name || ''} ${node.className || ''}`.toLowerCase();
  return (
    /\b(view|views|vista|vistas|screen|screens|storyboard|deck|canvas)\b/.test(signal) ||
    /\bflex-row|overflow-x-auto|snap-x\b/.test(node.className || '')
  );
}

function mobileFrameClass(baseClassName?: string): string | undefined {
  const cleaned = stripClassTokens(baseClassName, /\b(min-w-full|max-w-[^\s]+|w-screen)\b/g);
  return mergeClassNames(
    'w-full max-w-sm mx-auto min-h-screen bg-brand-light text-brand-dark rounded-3xl overflow-hidden border border-brand-mid/20 shadow-2xl',
    cleaned
  );
}

function forceMobileViewNode(node: DesignNode, index = 0): DesignNode {
  if (node.type !== 'container') {
    return {
      id: node.id || `mobile-view-${index + 1}`,
      name: node.name || `Mobile View ${index + 1}`,
      type: 'container',
      className: mobileFrameClass(),
      children: [node],
    };
  }

  return {
    ...node,
    name: node.name || `Mobile View ${index + 1}`,
    className: mobileFrameClass(node.className),
  };
}

function applyPromptLayoutHints(node: DesignNode, prompt: string): DesignNode {
  if (!isMobilePrompt(prompt)) {
    return node;
  }

  if (isLikelyViewDeck(node) && Array.isArray(node.children)) {
    return {
      ...node,
      className: mergeClassNames(
        'w-max min-w-full flex flex-row flex-wrap items-start content-start gap-8 p-6 bg-transparent border-none shadow-none rounded-none',
        stripClassTokens(node.className, /\bmin-w-full\b/g)
      ),
      children: node.children.map((child, index) =>
        child.type === 'container' ? forceMobileViewNode(child, index) : child
      ),
    };
  }

  if (looksLikeMobileNode(node) || node.type === 'container') {
    return forceMobileViewNode(node, 0);
  }

  return node;
}

function isImageFrameContainer(node: DesignNode): boolean {
  if (node.type !== 'container') {
    return false;
  }

  const className = node.className || '';
  const hasOverflow = /\boverflow-hidden\b/.test(className);
  const hasRounded = /\brounded(?:-[a-z0-9]+)?\b/.test(className);
  const hasSizing =
    /\b(?:h-(?!full\b)[^\s]+|min-h-[^\s]+|max-h-[^\s]+|aspect-[^\s]+)\b/.test(className);
  const nameIndicatesFrame = /\bimage\s*frame\b/i.test(node.name || '');

  return (hasOverflow && hasRounded && hasSizing) || nameIndicatesFrame;
}

function maybeWrapImageNode(node: DesignNode, siblingIndex: number): DesignNode {
  if (node.type !== 'image') {
    return node;
  }

  const className = node.className || '';
  const alreadySelfFramed =
    /\boverflow-hidden\b/.test(className) &&
    /\brounded(?:-[a-z0-9]+)?\b/.test(className) &&
    /\b(?:h-(?!full\b)[^\s]+|min-h-[^\s]+|max-h-[^\s]+|aspect-[^\s]+)\b/.test(className);

  if (alreadySelfFramed) {
    return node;
  }

  const imageName = node.name?.trim() || `Image ${siblingIndex + 1}`;
  const imageIdBase = node.id?.trim() || `image-${siblingIndex + 1}`;

  return {
    id: `${imageIdBase}-frame`,
    name: `${imageName} Frame`,
    type: 'container',
    className:
      'w-full overflow-hidden rounded-2xl min-h-56 md:min-h-72 bg-brand-subtle/30 shadow-md',
    children: [
      {
        ...node,
        className: mergeClassNames('w-full h-full object-cover', node.className),
      },
    ],
  };
}

function clampDimension(value: number): number {
  const rounded = Math.round(value);
  return Math.min(4000, Math.max(10, rounded));
}

function parsePlaceholdSize(src?: string): { width: number; height: number } | null {
  if (!src || !/https?:\/\/(?:www\.)?placehold\.co\//i.test(src)) {
    return null;
  }

  const match = src.match(/placehold\.co\/(\d{1,4})(?:x(\d{1,4}))?/i);
  if (!match) {
    return null;
  }

  const width = clampDimension(Number(match[1]));
  const height = clampDimension(Number(match[2] || match[1]));
  return { width, height };
}

function inferPlaceholderSize(node: DesignNode): { width: number; height: number } {
  const name = `${node.name || ''} ${node.id || ''}`.toLowerCase();
  const className = (node.className || '').toLowerCase();
  const fromExisting = parsePlaceholdSize(node.src);

  if (fromExisting) {
    return fromExisting;
  }

  if (/\bavatar|thumb|thumbnail|icon|badge\b/.test(name)) {
    return { width: 400, height: 400 };
  }

  if (/\blogo\b/.test(name)) {
    return { width: 360, height: 160 };
  }

  if (/\bhero|banner|cover\b/.test(name) || /\baspect-video\b/.test(className)) {
    return { width: 1600, height: 900 };
  }

  if (/\bportrait\b/.test(name)) {
    return { width: 800, height: 1000 };
  }

  if (/\bcard|gallery|feature|product|blog|content\b/.test(name)) {
    return { width: 800, height: 600 };
  }

  if (/\baspect-square\b/.test(className)) {
    return { width: 600, height: 600 };
  }

  return { width: 1200, height: 800 };
}

function encodePlaceholderText(input: string): string {
  const base = input.replace(/\s+/g, ' ').trim().slice(0, 48) || 'Placeholder Image';
  return encodeURIComponent(base).replace(/%20/g, '+');
}

function buildPlaceholdSrc(node: DesignNode): string {
  const { width, height } = inferPlaceholderSize(node);
  const text = encodePlaceholderText(node.name || node.id || 'Placeholder Image');
  return `${PLACEHOLDER_BASE_URL}/${width}x${height}/${PLACEHOLDER_BG}/${PLACEHOLDER_FG}/png?text=${text}&font=roboto`;
}

function normalizeImageSrc(node: DesignNode): string {
  const src = node.src?.trim();
  if (!src) {
    return buildPlaceholdSrc(node);
  }

  if (/^https?:\/\/(?:www\.)?placehold\.co\//i.test(src)) {
    return src;
  }

  return buildPlaceholdSrc(node);
}

function normalizeNodeClassName(
  node: DesignNode,
  path: string[],
  includeCanvasRootStyling = true
): string | undefined {
  const existing = node.className?.trim();
  const isRoot = path.length === 0 && includeCanvasRootStyling;
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;

  if (node.type === 'container') {
    const rootBaseClasses = isRoot
      ? 'w-full min-w-full bg-brand-light text-brand-dark rounded-2xl overflow-hidden border border-brand-mid/20 shadow-2xl'
      : undefined;

    const widthClass = !hasClassPattern(existing, /\bw-(?:full|screen|[0-9/]+)\b/) ? 'w-full' : undefined;
    const layoutClass =
      hasChildren && !hasClassPattern(existing, /\b(?:flex|grid|block|inline-flex|inline-grid)\b/)
        ? 'flex flex-col'
        : undefined;
    const gapClass =
      hasChildren &&
      node.children &&
      node.children.length > 1 &&
      !hasClassPattern(existing, /\b(?:gap|space-x|space-y)-[^\s]+\b/)
        ? 'gap-6'
        : undefined;

    return mergeClassNames(rootBaseClasses, widthClass, layoutClass, gapClass, existing);
  }

  if (node.type === 'text') {
    const colorClass = !hasClassPattern(existing, /\btext-brand-(?:dark|mid|light|orange|blue|green|subtle)\b/)
      ? 'text-brand-dark'
      : undefined;
    const sizeClass = !hasClassPattern(existing, /\btext-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl)\b/)
      ? 'text-base'
      : undefined;
    const leadingClass = !hasClassPattern(existing, /\bleading-[^\s]+\b/) ? 'leading-relaxed' : undefined;

    return mergeClassNames(colorClass, sizeClass, leadingClass, existing);
  }

  if (node.type === 'button') {
    const baseClasses =
      'inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition-colors duration-200';
    const colorClass =
      hasClassPattern(existing, /\bbg-brand-(?:dark|orange|blue|green|mid|subtle|light)\b/) &&
      hasClassPattern(existing, /\btext-brand-(?:dark|light|mid|orange|blue|green|subtle)\b/)
        ? undefined
        : 'bg-brand-dark text-brand-light hover:bg-brand-orange';

    return mergeClassNames(baseClasses, colorClass, existing);
  }

  if (node.type === 'image') {
    const widthClass = !hasClassPattern(existing, /\bw-(?:full|screen|[0-9/]+)\b/) ? 'w-full' : undefined;
    const heightClass = !hasClassPattern(existing, /\bh-(?:full|screen|[0-9/]+)\b/) ? 'h-full' : undefined;
    const hasFixedSize = hasClassPattern(
      existing,
      /\b(?:h-(?!full\b)[^\s]+|min-h-[^\s]+|max-h-[^\s]+|aspect-[^\s]+)\b/
    );
    const sizeClass = !hasFixedSize
      ? 'min-h-56 md:min-h-72'
      : undefined;
    const objectFitClass = !hasClassPattern(existing, /\bobject-(?:cover|contain|fill|none|scale-down)\b/)
      ? 'object-cover'
      : undefined;

    return mergeClassNames(widthClass, heightClass, sizeClass, objectFitClass, existing);
  }

  if (node.type === 'icon') {
    const sizeClass = !hasClassPattern(existing, /\b(?:w|h)-[^\s]+\b/) ? 'w-5 h-5' : undefined;
    const colorClass = !hasClassPattern(existing, /\btext-brand-(?:dark|mid|light|orange|blue|green|subtle)\b/)
      ? 'text-brand-dark'
      : undefined;

    return mergeClassNames(sizeClass, colorClass, existing);
  }

  return existing;
}

function ensureRootContainer(node: DesignNode): DesignNode {
  if (node.type === 'container') {
    return node;
  }

  return {
    id: 'generated-root',
    name: 'Generated Root',
    type: 'container',
    className:
      'w-full max-w-6xl mx-auto bg-brand-light text-brand-dark rounded-2xl overflow-hidden border border-brand-mid/20 shadow-2xl p-6 md:p-10',
    children: [node],
  };
}

function normalizeDesignNode(
  node: DesignNode,
  path: string[] = [],
  parentIsImageFrame = false,
  options: NormalizeDesignOptions = {}
): DesignNode {
  const normalizedOptions: Required<Omit<NormalizeDesignOptions, 'forcedRootId'>> &
    Pick<NormalizeDesignOptions, 'forcedRootId'> = {
    preserveProvidedIds: false,
    wrapImageChildren: true,
    includeCanvasRootStyling: true,
    ...options,
  };

  const siblingIndex = path.length === 0 ? 0 : Number(path[path.length - 1]) || 0;
  const nodeName = buildNodeName(node, siblingIndex);
  const existingId = typeof node.id === 'string' && node.id.trim() ? node.id.trim() : '';
  const baseId = existingId || slugify(nodeName);
  const pathSuffix =
    path.length > 0 ? `-${path.map((segment) => Number(segment) + 1).join('-')}` : '';
  const fallbackId = `node${pathSuffix || '-1'}`;

  const normalizedChildren = Array.isArray(node.children)
    ? node.children.map((child, childIndex) => {
        const preparedChild = !normalizedOptions.wrapImageChildren || parentIsImageFrame
          ? child
          : maybeWrapImageNode(child, childIndex);

        return normalizeDesignNode(
          preparedChild,
          [...path, String(childIndex)],
          isImageFrameContainer(preparedChild),
          normalizedOptions
        );
      })
    : undefined;

  let normalizedId: string;
  if (path.length === 0 && normalizedOptions.forcedRootId?.trim()) {
    normalizedId = normalizedOptions.forcedRootId.trim();
  } else if (normalizedOptions.preserveProvidedIds && existingId) {
    normalizedId = existingId;
  } else if (normalizedOptions.preserveProvidedIds) {
    normalizedId = `${slugify(baseId) || fallbackId}${pathSuffix}`;
  } else {
    normalizedId = `${slugify(baseId) || fallbackId}${pathSuffix}`;
  }

  const normalizedNode: DesignNode = {
    ...node,
    id: normalizedId,
    name: nodeName,
    children: normalizedChildren,
  };

  const normalizedSrc =
    normalizedNode.type === 'image'
      ? normalizeImageSrc(normalizedNode)
      : normalizedNode.src;

  return {
    ...normalizedNode,
    className: normalizeNodeClassName(
      normalizedNode,
      path,
      normalizedOptions.includeCanvasRootStyling
    ),
    src: normalizedSrc,
  };
}

function parseDesignNodeUnsafe(content: string): DesignNode {
  const sanitizedContent = sanitizeModelResponse(content);
  const jsonFragment = extractFirstJsonObject(sanitizedContent);
  const source = jsonFragment || sanitizedContent;

  const parsed = tryParseJsonCandidates(source);
  const candidate = isDesignNode(parsed) ? parsed : coerceToDesignNode(parsed);

  if (!candidate) {
    const parsedKeys = toRecord(parsed) ? Object.keys(parsed as Record<string, unknown>).slice(0, 12) : [];
    throw new Error(
      `The AI returned JSON, but it does not match the expected design schema. Root keys: ${parsedKeys.join(', ') || 'n/a'}`
    );
  }

  const rootNode = ensureRootContainer(candidate);
  return normalizeDesignNode(rootNode);
}

function parseDesignNode(content: string): DesignNode {
  try {
    return parseDesignNodeUnsafe(content);
  } catch (error) {
    console.warn('[Frontend] Failed to parse AI design JSON:', String(error));
    throw new Error(
      'The AI response was not valid JSON. Please try again or rephrase the prompt.'
    );
  }
}

function parseSingleNodeUnsafe(content: string, expectedRootId?: string): DesignNode {
  const sanitizedContent = sanitizeModelResponse(content);
  const jsonFragment = extractFirstJsonObject(sanitizedContent);
  const source = jsonFragment || sanitizedContent;

  const parsed = tryParseJsonCandidates(source);
  const candidate = isDesignNode(parsed) ? parsed : coerceToDesignNode(parsed);

  if (!candidate) {
    const parsedKeys = toRecord(parsed) ? Object.keys(parsed as Record<string, unknown>).slice(0, 12) : [];
    throw new Error(
      `The AI returned JSON, but it does not match the expected node schema. Root keys: ${parsedKeys.join(', ') || 'n/a'}`
    );
  }

  return normalizeDesignNode(candidate, [], false, {
    preserveProvidedIds: true,
    wrapImageChildren: false,
    includeCanvasRootStyling: false,
    forcedRootId: expectedRootId,
  });
}

function parseSingleNode(content: string, expectedRootId?: string): DesignNode {
  try {
    return parseSingleNodeUnsafe(content, expectedRootId);
  } catch (error) {
    console.warn('[Frontend] Failed to parse AI node JSON:', String(error));
    throw new Error('The AI response was not valid node JSON. Please try again.');
  }
}

function tryParsePreviewDesignNode(content: string, prompt?: string): DesignNode | null {
  if (content.trim().length < PREVIEW_MIN_CONTENT_LENGTH) {
    return null;
  }

  try {
    const parsed = parseDesignNodeUnsafe(content);
    return prompt ? applyPromptLayoutHints(parsed, prompt) : parsed;
  } catch {
    return null;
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

export async function generateDesignFromPrompt(
  userPrompt: string,
  onUpdate?: (chunk: StreamChunk) => void,
  onPreviewDesign?: (design: DesignNode) => void
): Promise<DesignNode> {
  console.log('[Frontend] Starting design request for prompt:', userPrompt);

  const controller = new AbortController();
  let didFirstChunkTimeout = false;
  let firstChunkReceived = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const clearFirstChunkTimeout = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const startFirstChunkTimeout = () => {
    clearFirstChunkTimeout();
    timeoutId = setTimeout(() => {
      didFirstChunkTimeout = true;
      console.warn(
        `[Frontend] First chunk timeout after ${FRONTEND_FIRST_CHUNK_TIMEOUT_MS / 1000}s while waiting for stream activity`
      );
      controller.abort();
    }, FRONTEND_FIRST_CHUNK_TIMEOUT_MS);
  };

  startFirstChunkTimeout();

  try {
    console.log('[Frontend] Sending fetch to /api/generate-design...');
    const startTime = performance.now();

    const response = await fetch(BACKEND_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt: userPrompt, mode: 'full' }),
    });

    if (!response.ok) {
      const responseText = await response.text();
      const backendError = extractBackendError(responseText);
      console.error(
        `[Frontend] Backend returned an error: ${response.status} - ${backendError}`
      );
      throw new Error(backendError);
    }
    
    if (!response.body) {
      throw new Error('The backend did not return any stream body.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';
    const samplePayloads: string[] = [];
    let lastPreviewEmit = 0;
    let lastPreviewSignature = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      if (!firstChunkReceived) {
        firstChunkReceived = true;
        clearFirstChunkTimeout();
      }
      
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      
      for (const line of lines) {
        const dataStr = extractDataPayloadFromSseLine(line);
        if (!dataStr || dataStr === '[DONE]') {
          continue;
        }

        if (samplePayloads.length < 5) {
          samplePayloads.push(dataStr.slice(0, 260));
        }

        try {
          const payload = JSON.parse(dataStr);
          const chunk = extractChunkFromSsePayload(payload);

          if (chunk.content) {
            fullContent += chunk.content;

            if (onPreviewDesign) {
              const now = performance.now();
              const shouldTryPreview = now - lastPreviewEmit >= PREVIEW_EMIT_INTERVAL_MS;

              if (shouldTryPreview) {
                const preview = tryParsePreviewDesignNode(fullContent, userPrompt);

                if (preview) {
                  const signature = `${preview.id || 'root'}:${preview.children?.length || 0}:${fullContent.length}`;
                  if (signature !== lastPreviewSignature) {
                    onPreviewDesign(preview);
                    lastPreviewSignature = signature;
                  }
                }

                lastPreviewEmit = now;
              }
            }
          }

          if (onUpdate && (chunk.reasoning || chunk.content)) {
            onUpdate(chunk);
          }
        } catch {
          // Ignore incomplete JSON chunks
        }
      }
    }

    const trailingPayload = extractDataPayloadFromSseLine(buffer);
    if (trailingPayload && trailingPayload !== '[DONE]') {
      if (samplePayloads.length < 5) {
        samplePayloads.push(trailingPayload.slice(0, 260));
      }

      try {
        const payload = JSON.parse(trailingPayload);
        const chunk = extractChunkFromSsePayload(payload);

        if (chunk.content) {
          fullContent += chunk.content;
        }

        if (onUpdate && (chunk.reasoning || chunk.content)) {
          onUpdate(chunk);
        }
      } catch {
        // Ignore trailing non-JSON payload.
      }
    }

    const endTime = performance.now();
    console.log(
      `[Frontend] Stream finished in ${((endTime - startTime) / 1000).toFixed(2)}s`
    );

    if (!fullContent.trim()) {
      console.error('[Frontend] Stream finished without content. Sample SSE payloads:', samplePayloads);
      throw new Error('The backend did not return any design content.');
    }

    const parsedJson = applyPromptLayoutHints(parseDesignNode(fullContent), userPrompt);
    console.log('[Frontend] Design JSON parsed successfully:', parsedJson);
    return parsedJson;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      if (didFirstChunkTimeout) {
        console.warn(
          `[Frontend] Request aborted after first chunk timeout (${FRONTEND_FIRST_CHUNK_TIMEOUT_MS / 1000}s).`
        );
        return getFallbackDesign(
          'The AI server did not start streaming in time. Please try again in a moment.'
        );
      }

      console.warn('[Frontend] Request aborted before completion.');
      return getFallbackDesign('The request was interrupted. Please try again.');
    }

    if (error instanceof TypeError) {
      console.warn('[Frontend] Network error while contacting the backend:', error.message);
      return getFallbackDesign(
        "We couldn't reach the AI server. Please verify that the backend is running."
      );
    }

    console.error('[Frontend] Request or parsing exception:', error);
    throw error;
  } finally {
    clearFirstChunkTimeout();
  }
}

export async function generateNodeFromPrompt(
  userPrompt: string,
  options?: {
    expectedRootId?: string;
    onUpdate?: (chunk: StreamChunk) => void;
  }
): Promise<DesignNode> {
  console.log('[Frontend] Starting node request for prompt:', userPrompt);

  const controller = new AbortController();
  let didFirstChunkTimeout = false;
  let firstChunkReceived = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const clearFirstChunkTimeout = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const startFirstChunkTimeout = () => {
    clearFirstChunkTimeout();
    timeoutId = setTimeout(() => {
      didFirstChunkTimeout = true;
      console.warn(
        `[Frontend] Node request timeout after ${FRONTEND_FIRST_CHUNK_TIMEOUT_MS / 1000}s while waiting for stream activity`
      );
      controller.abort();
    }, FRONTEND_FIRST_CHUNK_TIMEOUT_MS);
  };

  startFirstChunkTimeout();

  try {
    const response = await fetch(BACKEND_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt: userPrompt, mode: 'full' }),
    });

    if (!response.ok) {
      const responseText = await response.text();
      const backendError = extractBackendError(responseText);
      console.error(
        `[Frontend] Backend returned an error in node mode: ${response.status} - ${backendError}`
      );
      throw new Error(backendError);
    }

    if (!response.body) {
      throw new Error('The backend did not return any stream body.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';
    const samplePayloads: string[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      if (!firstChunkReceived) {
        firstChunkReceived = true;
        clearFirstChunkTimeout();
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const dataStr = extractDataPayloadFromSseLine(line);
        if (!dataStr || dataStr === '[DONE]') {
          continue;
        }

        if (samplePayloads.length < 5) {
          samplePayloads.push(dataStr.slice(0, 260));
        }

        try {
          const payload = JSON.parse(dataStr);
          const chunk = extractChunkFromSsePayload(payload);

          if (chunk.content) {
            fullContent += chunk.content;
          }

          if (options?.onUpdate && (chunk.reasoning || chunk.content)) {
            options.onUpdate(chunk);
          }
        } catch {
          // Ignore incomplete JSON chunks.
        }
      }
    }

    const trailingPayload = extractDataPayloadFromSseLine(buffer);
    if (trailingPayload && trailingPayload !== '[DONE]') {
      if (samplePayloads.length < 5) {
        samplePayloads.push(trailingPayload.slice(0, 260));
      }

      try {
        const payload = JSON.parse(trailingPayload);
        const chunk = extractChunkFromSsePayload(payload);

        if (chunk.content) {
          fullContent += chunk.content;
        }

        if (options?.onUpdate && (chunk.reasoning || chunk.content)) {
          options.onUpdate(chunk);
        }
      } catch {
        // Ignore trailing non-JSON payload.
      }
    }

    if (!fullContent.trim()) {
      console.error('[Frontend] Node stream finished without content. Sample SSE payloads:', samplePayloads);
      throw new Error('The backend did not return any node content.');
    }

    return parseSingleNode(fullContent, options?.expectedRootId);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      if (didFirstChunkTimeout) {
        throw new Error(
          'The AI server did not start streaming in time while generating the requested node.'
        );
      }

      throw new Error('The node generation request was interrupted. Please try again.');
    }

    if (error instanceof TypeError) {
      throw new Error("We couldn't reach the AI server. Please verify that the backend is running.");
    }

    throw error;
  } finally {
    clearFirstChunkTimeout();
  }
}
