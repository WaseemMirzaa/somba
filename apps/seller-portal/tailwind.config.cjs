const sombaPreset = require('@somba/ui-web/tailwind-preset');
/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [sombaPreset],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../../packages/ui-web/src/**/*.{ts,tsx}',
  ],
  theme: { extend: {} },
  plugins: [],
};
