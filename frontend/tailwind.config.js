module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './pages/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#fff5f6',
          100: '#ffeaea',
          200: '#ffd6d6',
          300: '#ffb3b3',
          400: '#ff8a8a',
          500: '#FF6B6B', // used in your next metadata
          600: '#e05555',
          700: '#b44343',
          800: '#8a3232',
          900: '#6b2222',
        },
        secondary: {
          50:  '#f3fdfc',
          100: '#e8fbfa',
          200: '#cdefef',
          300: '#9ff0e5',
          400: '#66e6d6',
          500: '#4ECDC4',
          600: '#3eaaa0', 
        },
        accent: {
          50:  '#fbfafc',
          100: '#f3f4f6',
          300: '#CBD5E1',
          400: '#94a3b8',
          500: '#334155',
        },
        border: '#e6e6ea',
      },
    },
  },
  plugins: [],
};