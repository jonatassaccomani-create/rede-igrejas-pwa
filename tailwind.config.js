/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7f8',
          100: '#d4eaee',
          200: '#aed6de',
          300: '#78b8c6',
          400: '#4294a7',
          500: '#27788c',
          600: '#1d6073',
          700: '#0f4c5c',
          800: '#0c3e4c',
          900: '#092e39',
        },
        accent: {
          500: '#c87d2e',
          600: '#a96620',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.05), 0 8px 24px -12px rgba(15, 23, 42, 0.08)',
        soft: '0 2px 10px -2px rgba(15, 76, 92, 0.14)',
      },
    },
  },
  plugins: [],
};
