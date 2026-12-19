/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Source Sans 3"', '"IBM Plex Sans"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        river: {
          950: '#0f1f1d',
          900: '#142625',
          800: '#1f3a37',
          700: '#185447',
          600: '#1f6a5a',
          100: '#edf5f2',
          50: '#f4f8f7',
        },
        stone: {
          50: '#f6f7f5',
          100: '#f0f3f1',
          200: '#e6ecea',
          300: '#d7dfdc',
          500: '#6f7f7c',
          700: '#4b5f5d',
          900: '#142625',
        },
        sand: {
          50: '#faf8f3',
          100: '#f4f1ea',
        },
        risk: {
          low: '#3f8f6b',
          medium: '#c48a1d',
          high: '#d46a2c',
          critical: '#c44b4b',
        },
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
      },
      boxShadow: {
        panel: '0 1px 2px rgba(20, 38, 37, 0.05)',
      },
    },
  },
  plugins: [],
}
