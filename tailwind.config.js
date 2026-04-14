import tailwindcssAnimate from 'tailwindcss-animate'

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  safelist: [
    {
      pattern: /^(block|inline-block|flex|inline-flex|grid|hidden|relative|absolute|sticky)$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern:
        /^(flex-(row|col)|items-(start|center|end)|justify-(start|center|between|end)|content-(start|center|end)|self-(start|center|end)|place-items-center|place-content-center|text-(left|center|right|justify))$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern: /^(w|h|min-h|max-h|max-w)-(full|screen|xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|[0-9]+|1\/2|1\/3|2\/3|1\/4|2\/4|3\/4|1\/5|2\/5|3\/5|4\/5|1\/6|2\/6|3\/6|4\/6|5\/6)$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern:
        /^(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space-x|space-y)-(0|0\.5|1|1\.5|2|2\.5|3|3\.5|4|5|6|7|8|9|10|11|12|14|16|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96)$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern: /^grid-cols-(1|2|3|4|5|6|12)$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern: /^rounded(?:-(none|sm|md|lg|xl|2xl|3xl|full))?$/,
    },
    {
      pattern: /^shadow(?:-(sm|md|lg|xl|2xl|none|inner))?$/,
    },
    {
      pattern: /^text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl)$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern: /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black|sans|serif)$/,
    },
    {
      pattern: /^leading-(none|tight|snug|normal|relaxed|loose|3|4|5|6|7|8|9|10)$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern: /^tracking-(tighter|tight|normal|wide|wider|widest)$/,
    },
    {
      pattern:
        /^(bg|text|border)-brand-(dark|light|mid|subtle|orange|blue|green)(\/(5|10|20|30|40|50|60|70|80|90))?$/,
      variants: ['sm', 'md', 'lg', 'hover'],
    },
    {
      pattern: /^(overflow-hidden|overflow-auto|overflow-visible|object-(cover|contain|fill|none|scale-down))$/,
      variants: ['sm', 'md', 'lg'],
    },
    {
      pattern:
        /^(transition|transition-colors|transition-all|duration-(75|100|150|200|300|500|700|1000)|ease-(linear|in|out|in-out))$/,
    },
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Arial", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      colors: {
        brand: {
          dark: 'rgb(var(--brand-dark-rgb) / <alpha-value>)',
          light: 'rgb(var(--brand-light-rgb) / <alpha-value>)',
          mid: 'rgb(var(--brand-mid-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--brand-subtle-rgb) / <alpha-value>)',
          orange: 'rgb(var(--brand-orange-rgb) / <alpha-value>)',
          blue: 'rgb(var(--brand-blue-rgb) / <alpha-value>)',
          green: 'rgb(var(--brand-green-rgb) / <alpha-value>)',
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
}
