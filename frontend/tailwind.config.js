// This file was updated for the new neutral color scheme
// Primary: neutral/slate family. Secondary: warm amber as a subtle accent.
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
          50:  '#fdf8fb',
          100: '#f9f0f5',
          200: '#f3dfe9',
          300: '#e8c5d8',
          400: '#dca7c4',
          500: '#d092b3',
          600: '#b97a9a',
          700: '#9d6681',
          800: '#7d5266',
          900: '#654353',
        },

        secondary: {
          50:  '#faf8fc',
          100: '#f3eef8',
          200: '#e5daf0',
          300: '#d1bce3',
          400: '#b899d4',
          500: '#a078c5',
          600: '#8862ac',
          700: '#705291',
          800: '#594275',
          900: '#493660',
        },
        sage: {
          50:  '#f7f9f7',
          100: '#eef2ee',
          200: '#dce5dc',
          300: '#c3d4c3',
          400: '#a5bfa5',
          500: '#89a889',
          600: '#6f8e6f',
          700: '#5a745a',
          800: '#485d48',
          900: '#3a4c3a',
        },
        neutral: {
          50:  '#fafaf9',
          100: '#f5f5f4',
          200: '#e7e5e4',
          300: '#d6d3d1',
          400: '#a8a29e',
          500: '#78716c',
          600: '#57534e',
          700: '#44403c',
          800: '#292524',
          900: '#1c1917',
        },
        border: '#e7e5e4',
      },
      fontFamily: {
        serif: ['Playfair Display', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'display': ['4.5rem', { lineHeight: '1', letterSpacing: '-0.02em', fontWeight: '700' }],
        'heading': ['3rem', { lineHeight: '1.1', letterSpacing: '-0.01em', fontWeight: '600' }],
      },
    },
  },
  plugins: [],
};
  // Pink color scheme disabled for now
