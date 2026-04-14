# Pencil AI Studio

Interactive design playground rebuilt on Next.js App Router so the UI and the OpenRouter integration live in the same application.

## Stack

- Next.js 16
- React 19
- Tailwind CSS
- Radix UI primitives
- OpenRouter via native Next API routes

## Getting Started

1. Create a `.env` file with:

```env
OPENROUTER_API_KEY=your_key_here
OPENROUTER_MODEL=google/gemini-3.1-flash-lite-preview
# Optional
OPENROUTER_TIMEOUT_MS=120000
```

2. Install dependencies:

```bash
bun install
```

3. Start the app:

```bash
bun run dev
```

4. Open `http://localhost:3000`.

## Scripts

- `bun run dev` starts the Next.js dev server
- `bun run build` creates the production build
- `bun run start` serves the production build
- `bun run typecheck` runs TypeScript validation
- `bun run lint` runs ESLint

## Architecture

- `app/` contains the Next.js App Router entrypoints and API routes
- `app/api/generate-design/route.ts` handles the server-side OpenRouter request
- `src/App.tsx` is the main client shell for the design workspace
- `src/server/openrouter.ts` contains the browser-side request and response parsing logic
- `src/lib/openrouter.ts` contains the server-side OpenRouter integration

## Notes

- The API route supports both `OPENROUTER_*` and legacy `VITE_OPENROUTER_*` env vars for compatibility.
- Free OpenRouter models can be slow, so the server timeout is configurable.
