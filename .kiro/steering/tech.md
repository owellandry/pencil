# Technology Stack

## Core Framework

- **Next.js 16** (App Router) - Full-stack React framework
- **React 19** - UI library with client components
- **TypeScript 6.0** - Type-safe development
- **Bun** - Package manager and runtime

## Styling & UI

- **Tailwind CSS 3.4** - Utility-first CSS framework
- **Radix UI** - Unstyled, accessible component primitives
  - Dropdown Menu, Label, Scroll Area, Separator, Slot, Tabs, Tooltip
- **tailwindcss-animate** - Animation utilities
- **Lucide React** - Icon library
- **Custom brand colors** - RGB-based theme system with CSS variables

## API Integration

- **OpenRouter API** - AI model provider for design generation
- **Edge Runtime** - API routes run on edge for performance
- **Server-Sent Events (SSE)** - Streaming responses from AI

## Utilities

- **clsx** + **tailwind-merge** - Conditional className composition
- **class-variance-authority** - Component variant management
- **jsonrepair** - JSON parsing and repair for AI responses

## Build System

- **Next.js compiler** - Built-in bundling and optimization
- **PostCSS** - CSS processing with Autoprefixer
- **ESLint** - Code linting with Next.js config

## Common Commands

```bash
# Development
bun run dev              # Start dev server on localhost:3000

# Production
bun run build            # Create optimized production build
bun run start            # Serve production build

# Quality Checks
bun run typecheck        # Run TypeScript compiler checks
bun run lint             # Run ESLint

# Package Management
bun install              # Install dependencies
```

## Environment Variables

Required in `.env`:
- `OPENROUTER_API_KEY` - API key for OpenRouter
- `OPENROUTER_MODEL` - Model identifier (e.g., google/gemini-3.1-flash-lite-preview)
- `OPENROUTER_TIMEOUT_MS` - Optional timeout in milliseconds (default: 120000)

## TypeScript Configuration

- **Target**: ES2017
- **Module**: ESNext with bundler resolution
- **JSX**: react-jsx (automatic runtime)
- **Strict mode**: Enabled
- **Path alias**: `@/*` maps to `./src/*`
- **No emit**: TypeScript used only for type checking
