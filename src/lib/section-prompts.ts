import { SectionType } from '@/types/section'

/**
 * Template for generating section-specific prompts
 * Each template includes purpose, expected components, constraints, and examples
 */
export interface SectionPromptTemplate {
  /** Purpose and role of this section in the overall design */
  purpose: string
  /** Expected components and patterns for this section */
  components: string[]
  /** Design constraints and rules specific to this section */
  constraints: string[]
  /** Example structures to guide generation */
  examples: string[]
}

/**
 * Section prompt templates for each section type
 * These guide the AI to generate better, more structured sections
 */
export const SECTION_TEMPLATES: Record<SectionType, SectionPromptTemplate> = {
  header: {
    purpose: 'Navigation and branding area at the top of the page. Provides site identity and primary navigation.',
    components: [
      'Brand cluster (logo + company name)',
      'Primary navigation links (horizontal menu)',
      'Header actions (login, signup, search, cart)',
      'Mobile menu toggle (hamburger icon)',
      'Optional: secondary navigation or utility links'
    ],
    constraints: [
      'Must be a container with horizontal layout',
      'Should have sticky positioning consideration',
      'Height typically 64-80px',
      'Use semantic naming: "Header Bar", "Brand Cluster", "Primary Navigation", "Header Actions"',
      'Navigation links should be in a container with flex layout',
      'Actions should be grouped in a separate container on the right',
      'Maintain visual hierarchy: logo prominent, nav secondary, actions tertiary'
    ],
    examples: [
      'Header Bar > [Brand Cluster (logo + text), Primary Navigation (links), Header Actions (buttons)]',
      'Header Bar > [Logo, Nav Links Container, Search + Login + Signup buttons]',
      'Header Bar > [Brand, Menu Items, CTA Button + Icon Button]'
    ]
  },

  hero: {
    purpose: 'Primary attention-grabbing section that communicates the main value proposition. First impression for visitors.',
    components: [
      'Headline (large, bold text)',
      'Supporting text (subheadline or description)',
      'Primary CTA button',
      'Secondary CTA button (optional)',
      'Hero media (image, illustration, or video placeholder)',
      'Optional: trust indicators, badges, or social proof'
    ],
    constraints: [
      'Must be a container with prominent visual hierarchy',
      'Headline should be the most prominent text element',
      'Typically uses two-column layout (content + media) or centered layout',
      'Height consideration: full viewport or 60-80vh',
      'Use semantic naming: "Hero Content", "Hero Media", "Primary CTA", "Secondary CTA"',
      'CTAs should be visually distinct with button type',
      'Supporting text should be readable but secondary to headline',
      'Media should balance with content (50/50 or 40/60 split)'
    ],
    examples: [
      'Hero Section > [Hero Content (headline + supporting text + CTA buttons), Hero Media (image)]',
      'Hero Section > [Centered Content (headline + description + button group), Background Media]',
      'Hero Section > [Text Column (headline + subtext + primary CTA + secondary CTA), Image Column]'
    ]
  },

  'primary-content': {
    purpose: 'Main content area showcasing key features, products, or information. Core value delivery section.',
    components: [
      'Section heading (optional)',
      'Content cards (feature cards, product cards, service cards)',
      'Grid or flex layouts for card arrangement',
      'Images or icons within cards',
      'Text blocks (titles, descriptions)',
      'Optional: CTAs within cards'
    ],
    constraints: [
      'Must be a container with clear content organization',
      'Use grid layouts for multiple items (2-4 columns typical)',
      'Cards should have consistent structure and spacing',
      'Use semantic naming: "Features Grid", "Feature Card", "Card Content", "Card Media"',
      'Maintain visual consistency across all cards',
      'Adequate spacing between cards (gap-6 to gap-8)',
      'Each card should have clear visual boundaries',
      'Support responsive layouts (stack on mobile)'
    ],
    examples: [
      'Primary Content > [Section Heading, Features Grid > [Feature Card 1, Feature Card 2, Feature Card 3]]',
      'Primary Content > [Content Grid > [Card (icon + title + description), Card, Card, Card]]',
      'Primary Content > [Products Section > [Product Grid > [Product Card (image + name + price + button)]]]'
    ]
  },

  'secondary-content': {
    purpose: 'Supporting content that reinforces the main message. Testimonials, stats, additional features, or social proof.',
    components: [
      'Section heading (optional)',
      'Supporting content patterns (testimonials, stats, logos, quotes)',
      'Alternative layouts (different from primary content)',
      'Images or avatars',
      'Text content (quotes, statistics, descriptions)',
      'Optional: background styling for visual separation'
    ],
    constraints: [
      'Must be a container with distinct visual treatment',
      'Should visually differ from primary content (different layout or style)',
      'Use semantic naming: "Testimonials Section", "Stats Grid", "Logo Cloud", "Quote Block"',
      'Consider alternating background colors for visual rhythm',
      'Spacing should create clear separation from primary content',
      'Content should be scannable and digestible',
      'Support various patterns: testimonials, statistics, partner logos, case studies'
    ],
    examples: [
      'Secondary Content > [Testimonials Grid > [Testimonial Card (quote + avatar + name + role)]]',
      'Secondary Content > [Stats Section > [Stat Block (number + label), Stat Block, Stat Block]]',
      'Secondary Content > [Logo Cloud > [Partner Logo, Partner Logo, Partner Logo]]',
      'Secondary Content > [Case Study > [Image + Content (heading + description + link)]]'
    ]
  },

  footer: {
    purpose: 'Bottom section with navigation, legal information, and additional resources. Site map and utility links.',
    components: [
      'Footer columns (multiple columns for link groups)',
      'Column headings (category labels)',
      'Link lists (navigation, resources, legal)',
      'Footer legal (copyright, privacy, terms)',
      'Optional: social media icons, newsletter signup, contact info',
      'Optional: footer branding (logo, tagline)'
    ],
    constraints: [
      'Must be a container with multi-column layout',
      'Typically 3-5 columns on desktop, stack on mobile',
      'Use semantic naming: "Footer Columns", "Footer Column", "Footer Legal", "Link List"',
      'Legal section should be visually separated (border-top or spacing)',
      'Links should be organized by category with clear headings',
      'Footer legal typically centered or left-aligned at bottom',
      'Text should be smaller than body text (text-sm)',
      'Consider dark background with light text for contrast'
    ],
    examples: [
      'Footer Section > [Footer Columns > [Column (heading + links), Column, Column], Footer Legal (copyright + links)]',
      'Footer Section > [Footer Main > [Brand Column, Links Column, Links Column, Contact Column], Footer Bottom (legal text + social icons)]',
      'Footer Section > [Footer Grid > [About Column, Product Column, Resources Column, Company Column], Footer Bar (copyright + privacy + terms)]'
    ]
  }
}

/**
 * Context information to inject into section prompts
 */
export interface SectionContext {
  /** User's original design prompt */
  userPrompt: string
  /** Existing sections for context (e.g., maintain consistency) */
  existingSections?: Array<{
    sectionType: SectionType
    sectionName: string
  }>
  /** Design preferences (colors, style, tone) */
  preferences?: {
    colorScheme?: string
    style?: string
    tone?: string
  }
}

/**
 * Build a specialized prompt for generating a specific section
 * Combines the section template with user context
 */
export function buildSectionPrompt(
  sectionType: SectionType,
  userPrompt: string,
  context?: Partial<SectionContext>
): string {
  const template = SECTION_TEMPLATES[sectionType]
  
  const prompt = `You are generating the ${sectionType.toUpperCase()} section of a web design.

USER REQUEST: ${userPrompt}

SECTION PURPOSE:
${template.purpose}

EXPECTED COMPONENTS:
${template.components.map((c, i) => `${i + 1}. ${c}`).join('\n')}

DESIGN CONSTRAINTS:
${template.constraints.map((c, i) => `${i + 1}. ${c}`).join('\n')}

STRUCTURE EXAMPLES:
${template.examples.map((e, i) => `${i + 1}. ${e}`).join('\n')}

${context?.existingSections && context.existingSections.length > 0 ? `
EXISTING SECTIONS (maintain consistency):
${context.existingSections.map(s => `- ${s.sectionType}: ${s.sectionName}`).join('\n')}
` : ''}

${context?.preferences ? `
DESIGN PREFERENCES:
${context.preferences.colorScheme ? `- Color Scheme: ${context.preferences.colorScheme}` : ''}
${context.preferences.style ? `- Style: ${context.preferences.style}` : ''}
${context.preferences.tone ? `- Tone: ${context.preferences.tone}` : ''}
` : ''}

IMPORTANT RULES:
1. Generate ONLY the ${sectionType} section, not the entire page
2. Use semantic, descriptive names for all nodes (e.g., "Primary CTA Button", not "button1")
3. Follow the structure examples but adapt to the user's specific request
4. Ensure the rootNode is a container with appropriate layout
5. Use valid Tailwind CSS classes (no arbitrary values with brackets)
6. Create a clear visual hierarchy with proper nesting (2-8 levels)
7. Include all expected components unless the user specifically requests otherwise
8. Make the section self-contained and composable with other sections

Generate a valid DesignSection JSON with the following structure:
{
  "sectionId": "unique-id",
  "sectionType": "${sectionType}",
  "sectionName": "Descriptive Section Name",
  "rootNode": {
    "type": "container",
    "name": "Section Root Name",
    "className": "tailwind classes",
    "children": [...]
  },
  "metadata": {
    "generatedAt": timestamp,
    "version": 1
  }
}

Generate the ${sectionType} section now:`

  return prompt
}

/**
 * Build a prompt for editing an existing section
 * Includes the current section JSON and edit instructions
 */
export function buildSectionEditPrompt(
  sectionType: SectionType,
  editPrompt: string,
  currentSectionJson: string,
  context?: Partial<SectionContext>
): string {
  const template = SECTION_TEMPLATES[sectionType]
  
  const prompt = `You are editing the ${sectionType.toUpperCase()} section of a web design.

EDIT REQUEST: ${editPrompt}

CURRENT SECTION JSON:
${currentSectionJson}

SECTION PURPOSE:
${template.purpose}

DESIGN CONSTRAINTS:
${template.constraints.map((c, i) => `${i + 1}. ${c}`).join('\n')}

${context?.preferences ? `
DESIGN PREFERENCES:
${context.preferences.colorScheme ? `- Color Scheme: ${context.preferences.colorScheme}` : ''}
${context.preferences.style ? `- Style: ${context.preferences.style}` : ''}
${context.preferences.tone ? `- Tone: ${context.preferences.tone}` : ''}
` : ''}

IMPORTANT RULES:
1. Make ONLY the changes requested in the edit prompt
2. Preserve the existing structure and components unless specifically asked to change them
3. Maintain the same sectionId and increment the version number
4. Keep semantic, descriptive names for all nodes
5. Use valid Tailwind CSS classes (no arbitrary values with brackets)
6. Ensure the section remains self-contained and composable
7. Preserve node IDs where possible to maintain references

Generate the updated DesignSection JSON with your edits applied.
Respond with ONLY the complete JSON, no explanations or markdown.`

  return prompt
}
