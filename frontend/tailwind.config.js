/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        app: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-alt': 'var(--surface-alt)',
        borderline: 'var(--border)',
        charcoal: {
          DEFAULT: 'var(--text)',
          muted: 'var(--text-muted)',
          soft: 'var(--text-muted)',
        },
        forest: {
          DEFAULT: 'var(--accent)',
          hover: '#133E2B',
          light: 'var(--surface-alt)',
          dark: '#0F382A',
        },
        limeaccent: {
          DEFAULT: 'var(--accent-lime)',
          soft: '#F3FDC9',
          hover: '#D0EE55',
        },
        terracotta: {
          DEFAULT: 'var(--accent-warm)',
          hover: '#A4471B',
          light: 'var(--surface-alt)',
        },
        moss: {
          DEFAULT: 'var(--accent-vibrant)',
          hover: '#25653A',
          light: 'var(--surface-alt)',
        },
        sand: {
          DEFAULT: 'var(--surface-alt)',
          light: 'var(--surface-alt)',
          dark: 'var(--border)',
        },
        paper: 'var(--bg)',
        darkbg: '#0D1310',
        darkcard: '#141C17',
        darkborder: '#27382F',
        darktext: '#EDF3EE',
      },
      fontFamily: {
        display: ['Manrope', 'Plus Jakarta Sans', 'sans-serif'],
        sans: ['Plus Jakarta Sans', 'Noto Sans Devanagari', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
        serif: ['Outfit', 'Plus Jakarta Sans', 'sans-serif'],
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
      boxShadow: {
        'eco': '0 2px 10px rgba(19, 26, 21, 0.04)',
        'eco-lg': '0 12px 32px rgba(19, 26, 21, 0.07)',
        'eco-xl': '0 20px 48px rgba(19, 26, 21, 0.1)',
      },
    },
  },
  plugins: [],
};
