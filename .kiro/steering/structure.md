# Project Structure

## Root Layout

```
/
├── app/                    # Next.js App Router (pages & API routes)
├── src/                    # Application source code
├── public/                 # Static assets
├── .kiro/                  # Kiro AI configuration
└── .next/                  # Next.js build output (generated)
```

## App Directory (`app/`)

Next.js App Router structure with server and client boundaries:

- `app/page.tsx` - Root page that renders the main App component
- `app/layout.tsx` - Root layout with metadata and global styles
- `app/globals.css` - Global CSS including Tailwind directives and CSS variables
- `app/api/` - API route handlers
  - `app/api/generate-design/route.ts` - Edge function for OpenRouter streaming

## Source Directory (`src/`)

Main application code organized by concern:

### Core Application
- `src/App.tsx` - Main client component with design state management
  - Manages current design tree, selection state, and AI edit targets
  - Provides node finding and updating utilities
  - Orchestrates CanvasArea and AIChatPanel

### Components (`src/components/`)

- `src/components/layout/` - Major layout sections
  - `CanvasArea` - Design canvas and property panels
  - `AIChatPanel` - AI chat interface for design generation

- `src/components/canvas/` - Canvas-specific components
  - `DesignRenderer.tsx` - Renders design node tree to visual elements

- `src/components/shared/` - Reusable UI components
  - `AccordionSection.tsx` - Collapsible sections
  - `LayerItem.tsx` - Layer tree items
  - `PropertyInput.tsx` - Property editing inputs
  - `ToolButton.tsx` - Toolbar buttons

- `src/components/ui/` - Radix UI wrapper components (shadcn/ui pattern)
  - Pre-styled, accessible primitives
  - Consistent with Tailwind theme

### Library Code (`src/lib/`)

- `src/lib/openrouter.ts` - Server-side OpenRouter API integration
  - Handles streaming requests and SSE formatting
  - Error handling with custom error classes

- `src/lib/utils.ts` - Utility functions (cn for className merging)

### Server Code (`src/server/`)

- `src/server/openrouter.ts` - Client-side OpenRouter request logic
  - Parses SSE streams from API route
  - Handles JSON repair for AI responses

### Types (`src/types/`)

- `src/types/design.ts` - Core design node type definitions
  - `DesignNode` interface for the design tree structure

## Public Assets (`public/`)

- `public/favicon.svg` - Site favicon
- `public/icons.svg` - SVG sprite sheet for icons

## Configuration Files

- `next.config.ts` - Next.js configuration
- `tsconfig.json` - TypeScript compiler options
- `tailwind.config.js` - Tailwind CSS configuration with brand colors and safelist
- `postcss.config.js` - PostCSS configuration
- `eslint.config.js` - ESLint rules
- `components.json` - shadcn/ui component configuration
- `.env` - Environment variables (not committed)

## Key Patterns

### State Management
- React useState for local component state
- Props drilling for shared state between CanvasArea and AIChatPanel
- Immutable updates using spread operators and mapping

### Server/Client Boundaries
- `'use client'` directive for interactive components
- API routes handle server-side logic and secrets
- Edge runtime for API routes to reduce latency

### Styling Approach
- Tailwind utility classes for styling
- Custom brand color system via CSS variables
- Extensive safelist for dynamic className generation
- Component variants using class-variance-authority

### Type Safety
- Strict TypeScript with no implicit any
- Shared types in `src/types/`
- Path alias `@/*` for clean imports
