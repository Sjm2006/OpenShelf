/** @type {import('tailwindcss').Config} */
const c = (n) => `rgb(var(--${n}-rgb) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { paper: c('paper'), sheet: c('sheet'), ink: c('ink'), muted: c('muted'), cobalt: c('cobalt'), vermilion: c('vermilion') },
      fontFamily: {
        sans: ['"Instrument Sans Variable"', 'system-ui', 'sans-serif'],
        serif: ['"Fraunces Variable"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
