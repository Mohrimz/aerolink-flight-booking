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
        aerolink: {
          navy: '#0f172a',
          blue: '#0284c7',
          sky: '#38bdf8',
          mist: '#e0f2fe',
          sand: '#f8fafc',
        },
      },
      boxShadow: {
        soft: '0 20px 60px -20px rgba(15, 23, 42, 0.28)',
      },
    },
  },
  plugins: [],
}
