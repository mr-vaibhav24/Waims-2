import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        waims: {
          charcoal: '#303030',
          charcoalHover: '#1A1A1A',
          blueAccent: '#1D41BD',
          blueFocus: '#2552E0',
          navy950: '#060F2B',
          navy900: '#0B1A45',
          navy800: '#122A6B',
          navy700: '#1B3A8F',
          navy600: '#2447B3'
        },
        status: {
          done: '#059669',
          progress: '#D97706',
          critical: '#E51C00'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        devanagari: ['Noto Sans Devanagari', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace']
      }
    }
  },
  plugins: []
};

export default config;

