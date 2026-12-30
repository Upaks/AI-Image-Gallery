/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Enable class-based dark mode
  theme: {
    extend: {
      // Landing page only (see src/pages/landing)
      fontFamily: {
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        signal: '#e8a33d',
        lp: {
          bg: '#0e0d0c',
          raise: '#151413',
          line: '#2a2724',
          text: '#ece6da',
          dim: '#9a9488',
        },
      },
    },
  },
  plugins: [],
}
