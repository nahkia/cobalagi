/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 50: '#f1f5fa', 100: '#dfe7f2', 200: '#b9c8de', 300: '#8aa2c4', 400: '#5a7aa6', 500: '#3b5b88', 600: '#2a4570', 700: '#1c3358', 800: '#12254a', 900: '#0b1a35', 950: '#07122a' },
        leaf: { 50: '#ecfdf3', 100: '#d1fadf', 200: '#a6f4c5', 300: '#6ce9a6', 400: '#32d583', 500: '#12b76a', 600: '#039855', 700: '#027a48', 800: '#05603a', 900: '#054f31' },
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(11,26,53,.06), 0 1px 3px rgba(11,26,53,.06)' },
    },
  },
  plugins: [],
};
