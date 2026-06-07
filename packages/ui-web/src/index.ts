/**
 * @somba/ui-web — shared web design system
 *
 * Token files:
 *   CSS vars  → import '@somba/ui-web/tokens.css'  (in each app's global CSS entry)
 *   Tailwind  → require('@somba/ui-web/tailwind-preset') in tailwind.config.js
 *
 * No React components exist yet — they are added in P5–P9.
 * This file documents the public surface of the package for TypeScript consumers.
 */

// Re-export preset path as a string constant so TS consumers can
// reference it without needing to know the relative path.
export const TAILWIND_PRESET_PATH = require.resolve('../tailwind-preset.cjs');

// Token CSS path (for vite/webpack `import` aliasing if needed)
export const TOKENS_CSS_PATH = require.resolve('./tokens.css');
