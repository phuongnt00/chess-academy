/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: { 50: '#eef6f1', 100: '#d5eadc', 200: '#a9d3b8', 300: '#74b48d', 400: '#469269', 500: '#2b7550', 600: '#1f5d3f', 700: '#184a33', 800: '#123a28', 900: '#0c2a1d' },
        wood: { 50: '#faf6f0', 100: '#f2e8d8', 200: '#e5d0ad', 300: '#d4b07c', 400: '#c08f52', 500: '#a8743a', 600: '#8a5c2e', 700: '#6c4726', 800: '#4f3420', 900: '#3a2718' },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      boxShadow: { card: '0 1px 2px rgba(16,42,29,.06), 0 4px 16px rgba(16,42,29,.06)' },
      keyframes: {
        pulseDot: { '0%,100%': { transform: 'scale(1)', opacity: '.9' }, '50%': { transform: 'scale(1.25)', opacity: '.6' } },
        pop: { '0%': { transform: 'scale(.9)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
      },
      animation: { pulseDot: 'pulseDot 1.4s ease-in-out infinite', pop: 'pop .18s ease-out' },
    },
  },
  plugins: [],
};
