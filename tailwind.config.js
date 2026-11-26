/** Tailwind mapeado para os tokens de src/styles/tokens.css — não use cores soltas. */
const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]
const brand = Object.fromEntries(shades.map((s) => [s, `rgb(var(--brand-${s}-rgb) / <alpha-value>)`]))

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  // classes montadas dinamicamente (btn-${variant})
  safelist: ['btn-primary', 'btn-gold', 'btn-secondary', 'btn-ghost', 'btn-danger', 'btn-sm'],
  theme: {
    extend: {
      colors: {
        brand,
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        line: 'var(--border)',
        ink: 'var(--text)',
        muted: 'var(--text-muted)',
        subtle: 'var(--text-subtle)',
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
      },
      fontFamily: {
        display: ['Montserrat', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { field: '14px', card: '24px', hero: '28px' },
      maxWidth: { content: '1500px' },
    },
  },
  plugins: [],
}
