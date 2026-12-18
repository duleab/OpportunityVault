/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Opportunity Vault V2 — Minimalist SaaS palette (CSS-variable backed)
        navy:            'var(--ov-navy)',
        primary:         'var(--ov-primary)',
        'primary-hover': 'var(--ov-primary-hover)',
        teal:            'var(--ov-teal)',
        base:            'var(--ov-bg)',
        surface:         'var(--ov-surface)',
        'surface-2':     'var(--ov-surface-2)',
        'surface-3':     'var(--ov-surface-3)',
        accent:          'var(--ov-primary)',
        'accent-hover':  'var(--ov-primary-hover)',
        'accent-light':  'var(--ov-primary-soft)',
        accent2:         'var(--ov-teal)',
        warning:         'var(--ov-warning)',
        danger:          'var(--ov-danger)',
        muted:           'var(--ov-text-muted)',
        'sidebar-bg':    'var(--ov-surface)',
        border:          'var(--ov-border)',
        text:            'var(--ov-text)',
        'text-muted':    'var(--ov-text-muted)',
        'text-dim':      'var(--ov-text-dim)',
      },
      fontFamily: {
        sans:    ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Inter', 'system-ui', 'sans-serif'],
        mono:    ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs:   ['0.75rem',   { lineHeight: '1rem' }],
        sm:   ['0.875rem',  { lineHeight: '1.375rem' }],
        base: ['0.9375rem', { lineHeight: '1.5rem' }],
        lg:   ['1.125rem',  { lineHeight: '1.5rem' }],
        xl:   ['1.25rem',   { lineHeight: '1.75rem' }],
        '2xl':['1.5rem',    { lineHeight: '2rem' }],
        '3xl':['1.875rem',  { lineHeight: '2.25rem' }],
      },
      boxShadow: {
        card:         '0 1px 2px rgba(16, 42, 67, 0.04)',
        'card-hover': '0 2px 6px rgba(16, 42, 67, 0.06)',
        input:        '0 1px 2px rgba(16, 42, 67, 0.03)',
      },
      borderRadius: {
        sm:      '4px',
        DEFAULT: '6px',
        md:      '6px',
        lg:      '8px',
        xl:      '10px',
        '2xl':   '12px',
      },
    },
  },
  plugins: [],
};
