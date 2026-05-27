/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        paper: '#f7f4ef',
        ink: {
          DEFAULT: '#1a1a1a',
          muted: '#4a4a4a',
          faint: '#8a8a8a',
        },
        green: {
          DEFAULT: '#2d7a3a',
          light: '#e8f5ea',
          dark: '#1e5227',
        },
        amber: {
          DEFAULT: '#c97820',
          light: '#fdf3e3',
          dark: '#8a5115',
        },
        red: {
          DEFAULT: '#c0392b',
          light: '#fdecea',
          dark: '#7d241a',
        },
        crimson: {
          DEFAULT: '#8b0000',
          light: '#f9e6e6',
          dark: '#5a0000',
        },
      },
    },
  },
  plugins: [],
}
