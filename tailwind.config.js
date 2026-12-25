const token = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: token('background'),
        foreground: token('foreground'),
        card: token('card'),
        border: token('border'),
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        secondary: token('secondary'),
        ring: token('ring'),
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
      },
      fontFamily: { sans: token('font-sans'), mono: token('font-mono') },
      boxShadow: { window: '4px 4px 0 #000000' },
    },
  },
};
