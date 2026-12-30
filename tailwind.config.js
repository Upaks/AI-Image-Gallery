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
        // Workspace (Gallery) tokens: driven by CSS variables so one set of
        // classes serves both the dark and the warm "paper" light theme.
        wk: {
          bg: "rgb(var(--wk-bg) / <alpha-value>)",
          raise: "rgb(var(--wk-raise) / <alpha-value>)",
          line: "rgb(var(--wk-line) / <alpha-value>)",
          text: "rgb(var(--wk-text) / <alpha-value>)",
          dim: "rgb(var(--wk-dim) / <alpha-value>)",
          accent: "rgb(var(--wk-accent) / <alpha-value>)",
          mount: "rgb(var(--wk-mount) / <alpha-value>)",
          danger: "rgb(var(--wk-danger) / <alpha-value>)",
        },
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
