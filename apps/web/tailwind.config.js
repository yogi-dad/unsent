/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        graphite: { DEFAULT: '#1C1C1E', light: '#2C2C2E' },
        slate: { DEFAULT: '#3A3A3C', warm: '#48484A' },
        mist: { DEFAULT: '#8E8E93' },
        ivory: { DEFAULT: '#F2F2F7' },
        amber: { muted: '#D4A853' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['Lora', 'Georgia', 'serif'],
      },
      lineHeight: {
        relaxed: '1.8',
        loose: '2.0',
      },
    },
  },
  plugins: [],
};
