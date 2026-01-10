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
          50:  '#faf8f6',
          100: '#f4f0eb',
          200: '#e6dfd6',
          300: '#d4c8ba',
          400: '#bdaa96',
          500: '#a08974', // WARM TAUPE
          600: '#836d5e',
          700: '#67544a',
          800: '#4b3d35',
          900: '#312823'
        },

        secondary: {
          50:  '#fcf7f4',
          100: '#f7ebe4',
          200: '#edd5c7',
          300: '#deb8a2',
          400: '#ca9678',
          500: '#b57556', // TERRACOTTA
          600: '#945d44',
          700: '#724735',
          800: '#513327',
          900: '#32211a'
        },

        accent: {
          50:  '#fef9f5',
          100: '#fcf1e7',
          200: '#f8e1cd',
          300: '#f2caa8',
          400: '#e9ad7d',
          500: '#dd8f56'  // BURNT ORANGE
        },

        highlight: {
          50:  '#f9faf8',
          100: '#f1f4ed',
          200: '#e0e7d7',
          300: '#c8d6b7',
          400: '#abc091',
          500: '#8da870'  // SAGE GREEN
        },

        muted: '#f9f7f5',
        border: '#e6dfd6' // soft pearl-gray border

      }
    }
  },
  plugins: [],
};
  // Pink color scheme disabled for now
