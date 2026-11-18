import type { Config } from 'tailwindcss';

/*
 * P0-T10: Tailwind theme mapped to the design tokens in design-system/tokens.css
 * (loaded by src/app/globals.css). Use these names instead of raw hex colours, so
 * light/dark themes and future token changes apply everywhere.
 *
 *   surfaces: bg, bg-2, surface, surface-2, canvas      text: ink, ink-2
 *   lines:    line, line-strong                         brand: accent, accent-2, accent-soft
 *   actions:  primary, primary-hover, primary-text      status: ok, warn, danger, info, idle (+ -bg)
 *   ramps:    char-50..950, blue-50..950, gold-*        panel: frame, side-text, side-muted
 */
const v = (name: string) => `var(--${name})`;
const ramp = (prefix: string, steps: number[]) =>
  Object.fromEntries(steps.map((s) => [s, v(`${prefix}-${s}`)]));

const config: Config = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}', '../../packages/ui/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: v('bg'), 2: v('bg-2') },
        surface: { DEFAULT: v('p-surface'), 2: v('p-surface-2') },
        canvas: v('p-canvas'),
        hover: v('p-hover'),
        border: v('p-border'),
        ink: { DEFAULT: v('p-text'), 2: v('p-text-2') },
        line: { DEFAULT: v('line'), strong: v('line-strong') },
        accent: { DEFAULT: v('p-accent'), 2: v('p-accent-2'), soft: v('p-accent-soft') },
        primary: { DEFAULT: v('p-primary'), hover: v('p-primary-hover'), text: v('p-primary-text') },
        frame: v('p-frame'),
        side: { text: v('p-side-text'), muted: v('p-side-muted'), hover: v('p-side-hover'), active: v('p-side-active') },
        ok: { DEFAULT: v('ok'), bg: v('ok-bg') },
        warn: { DEFAULT: v('warn'), bg: v('warn-bg') },
        danger: { DEFAULT: v('danger'), bg: v('danger-bg') },
        info: { DEFAULT: v('info'), bg: v('info-bg') },
        idle: { DEFAULT: v('idle'), bg: v('idle-bg') },
        char: ramp('char', [0, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        blue: ramp('blue', [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        gold: ramp('gold', [300, 500, 700]),
      },
      fontFamily: {
        sans: ['var(--font-ui)'],
        read: ['var(--font-read)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        xs: v('radius-xs'),
        sm: v('radius-sm'),
        md: v('radius-md'),
        lg: v('radius-lg'),
        xl: v('radius-xl'),
      },
      boxShadow: {
        sm: v('shadow-sm'),
        md: v('shadow-md'),
        lg: v('shadow-lg'),
        card: v('p-shadow-card'),
        focus: v('focus-ring'),
      },
      backgroundImage: {
        'grad-cta': v('grad-cta'),
        'grad-fresh': v('grad-fresh'),
        'grad-heading': v('grad-heading'),
        'grad-footer': v('grad-footer'),
        'grad-side': v('grad-side'),
        'grad-gold': v('grad-gold'),
      },
      transitionDuration: { fast: '150ms', base: '220ms' },
      transitionTimingFunction: { out: 'cubic-bezier(.2,.8,.2,1)' },
    },
  },
  plugins: [],
};

export default config;
