/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta principal — verde florícola profundo
        forest: {
          50:  '#f0f7f1',
          100: '#d9ede0',
          200: '#b4dbc2',
          300: '#82c19e',
          400: '#4ea176',
          500: '#2d855a',
          600: '#1f6b47',
          700: '#1a5539',
          800: '#17432e',
          900: '#133827',
          950: '#0a2018',
        },
        // Acento — rosa flor
        bloom: {
          50:  '#fff1f3',
          100: '#ffe4e8',
          200: '#ffccd5',
          300: '#ffa0b0',
          400: '#ff6b84',
          500: '#f83a58',
          600: '#e51d40',
          700: '#c11133',
          800: '#a0122f',
          900: '#87132d',
        },
        // Neutros cálidos — tierra
        earth: {
          50:  '#faf8f5',
          100: '#f3ede4',
          200: '#e5d9c9',
          300: '#d3bfa5',
          400: '#bc9f7e',
          500: '#a8845f',
          600: '#906d4e',
          700: '#775841',
          800: '#634a39',
          900: '#533f31',
        },
      },
      fontFamily: {
        display: ['"Sora"', 'sans-serif'],
        body:    ['"DM Sans"', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'card':  '0 1px 3px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.06)',
        'card-hover': '0 4px 12px 0 rgb(0 0 0 / 0.10)',
        'glow-green': '0 0 20px -4px rgb(45 133 90 / 0.4)',
      },
    },
  },
  plugins: [],
}
