/**
 * Somba&Teka — Tailwind v3 preset
 * Maps theme keys to the CSS custom properties defined in src/tokens.css.
 * Each web app's tailwind.config.js should import and spread this preset:
 *   const sombaPreset = require('@somba/ui-web/tailwind-preset');
 *   module.exports = { presets: [sombaPreset], ... };
 *
 * No raw hex or px values here — every value references a CSS var.
 */

/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      /* ============================================================
       * COLOURS (arch §9.3)
       * ============================================================ */
      colors: {
        primary: 'var(--color-primary)',
        'primary-hover': 'var(--color-primary-hover)',
        'primary-soft': 'var(--color-primary-soft)',
        accent: 'var(--color-accent)',
        'accent-hover': 'var(--color-accent-hover)',
        'accent-soft': 'var(--color-accent-soft)',
        ink: 'var(--color-ink)',
        'ink-2': 'var(--color-ink-2)',
        muted: 'var(--color-muted)',
        line: 'var(--color-line)',
        surface: 'var(--color-surface)',
        bg: 'var(--color-bg)',
        'bg-inverse': 'var(--color-bg-inverse)',
        'on-primary': 'var(--color-on-primary)',
        'on-accent': 'var(--color-on-accent)',
        success: 'var(--color-success)',
        'success-soft': 'var(--color-success-soft)',
        warning: 'var(--color-warning)',
        'warning-soft': 'var(--color-warning-soft)',
        danger: 'var(--color-danger)',
        'danger-soft': 'var(--color-danger-soft)',
        info: 'var(--color-info)',
        'info-soft': 'var(--color-info-soft)',
        neutral: 'var(--color-neutral)',
        'neutral-soft': 'var(--color-neutral-soft)',
      },

      /* ============================================================
       * FONT FAMILIES (arch §9.2)
       * ============================================================ */
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)'],
      },

      /* ============================================================
       * FONT SIZE — with default line-heights (arch §9.2)
       * ============================================================ */
      fontSize: {
        xs: ['var(--text-xs)', { lineHeight: 'var(--leading-xs)' }],
        sm: ['var(--text-sm)', { lineHeight: 'var(--leading-sm)' }],
        base: ['var(--text-base)', { lineHeight: 'var(--leading-base)' }],
        md: ['var(--text-md)', { lineHeight: 'var(--leading-md)' }],
        lg: ['var(--text-lg)', { lineHeight: 'var(--leading-lg)' }],
        xl: ['var(--text-xl)', { lineHeight: 'var(--leading-xl)' }],
        '2xl': ['var(--text-2xl)', { lineHeight: 'var(--leading-2xl)' }],
        '3xl': ['var(--text-3xl)', { lineHeight: 'var(--leading-3xl)' }],
        '4xl': ['var(--text-4xl)', { lineHeight: 'var(--leading-4xl)' }],
      },

      /* ============================================================
       * SPACING — 4-pt scale (arch §9.4)
       * Tailwind spacing keys map to the CSS var; 1 = 4px, 2 = 8px, etc.
       * ============================================================ */
      spacing: {
        0: 'var(--space-0)',
        1: 'var(--space-1)',
        2: 'var(--space-2)',
        3: 'var(--space-3)',
        4: 'var(--space-4)',
        5: 'var(--space-5)',
        6: 'var(--space-6)',
        8: 'var(--space-8)',
        10: 'var(--space-10)',
        12: 'var(--space-12)',
        16: 'var(--space-16)',
      },

      /* ============================================================
       * BORDER RADIUS (arch §9.4)
       * ============================================================ */
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        pill: 'var(--radius-pill)',
      },

      /* ============================================================
       * BOX SHADOW (arch §9.4)
       * ============================================================ */
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },

      /* ============================================================
       * TRANSITION DURATION (arch §9.4 motion)
       * ============================================================ */
      transitionDuration: {
        fast: 'var(--motion-fast)',
        base: 'var(--motion-base)',
        slow: 'var(--motion-slow)',
      },

      /* ============================================================
       * TRANSITION TIMING FUNCTION (arch §9.4 motion)
       * ============================================================ */
      transitionTimingFunction: {
        standard: 'var(--motion-standard)',
        emphasis: 'var(--motion-emphasis)',
      },
    },
  },
};
