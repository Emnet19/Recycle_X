/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#54258C',
          dark: '#482078',
          tint: '#EEE8F6',
          soft: '#F5F1FA',
        },
        canvas: '#F7F6FA',
        ink: '#24222B',
        muted: '#85828D',
        line: '#EAE8EF',
      },
    },
  },
  plugins: [],
};
