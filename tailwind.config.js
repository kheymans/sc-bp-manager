/** @type {import('tailwindcss').Config} */
// Palette sampled from the in-game Fabrication Kiosk (Star Citizen 4.10).
module.exports = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}', './features/**/*.{js,ts,jsx,tsx,mdx}', './core/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: '#061012',
        deep: '#0a1a1d',
        panel: '#0d2024',
        bar: '#14302f',
        line: '#2b5552',
        teal: '#6fd3c4',
        aqua: '#9ff0e2',
        fog: '#b9d3cf',
        gold: '#e2c64a',
        amber: '#f08a2c',
      },
      fontFamily: {
        cond: ['"Barlow Condensed"', '"Arial Narrow"', 'sans-serif'],
        body: ['Barlow', '"Inter"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
