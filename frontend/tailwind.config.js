/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Deep charcoal ink for text and dark surfaces
        ink: {
          DEFAULT: '#1a1a2e',
          soft: '#2c2c44',
          muted: '#6b6b80',
        },
        // Warm off-white / soft sand backgrounds
        sand: {
          DEFAULT: '#faf8f5',
          deep: '#f5f1ea',
          line: '#ece6dc',
        },
        // Primary warm amber/terracotta accent
        brand: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'Segoe UI', 'Arial', 'sans-serif'],
        display: ['var(--font-sora)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 24px 60px -24px rgba(26, 26, 46, 0.20)',
        card: '0 10px 30px -16px rgba(26, 26, 46, 0.18)',
        glow: '0 18px 40px -16px rgba(234, 88, 12, 0.45)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};
