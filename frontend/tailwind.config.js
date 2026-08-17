/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      colors: {
        cryptic: {
          dark: '#000000',
          surface: '#111111',
          card: '#1A1A1A',
          border: '#333333',
          text: '#FFFFFF',
          muted: '#888888',
          accent: '#00FF66',
          error: '#FF3333',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        'none': '0px',
        'sm': '2px',
        DEFAULT: '4px',
        'md': '4px',
        'lg': '4px',
        'xl': '4px',
        '2xl': '4px',
        '3xl': '4px',
      }
    },
  },
  plugins: [],
}
