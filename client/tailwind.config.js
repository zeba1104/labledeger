import defaultColors from 'tailwindcss/colors';

// Every colour family resolves to a CSS variable from src/styles/palette.css,
// so light/dark theming happens in one place. Values are "R G B" triplets,
// which keeps Tailwind opacity modifiers (bg-brand-500/20) working.
const STOPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const ramp = (name) =>
  Object.fromEntries(STOPS.map((s) => [s, `rgb(var(--c-${name}-${s}) / <alpha-value>)`]));

const brand = ramp('brand');
const danger = ramp('danger');
const neutral = ramp('neutral');

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)'],
      },
      colors: {
        // Semantic families (preferred for new code)
        brand,
        danger,
        neutral,
        // Fixed dark ink for surfaces that stay dark in both themes (camera view, tooltips)
        ink: defaultColors.slate,

        // Legacy names: red is the crimson brand, rose its secondary accent
        // (same values as labledeger.vercel.app); slate/gray follow the active theme.
        red: brand,
        rose: ramp('rose'),
        labred: ramp('rose'),
        slate: neutral,
        gray: neutral,
        clinical: neutral,

        // Status hues with dark-mode variants
        emerald: ramp('emerald'),
        amber: ramp('amber'),
        blue: ramp('blue'),
        purple: ramp('purple'),
        cyan: ramp('cyan'),
        sky: ramp('sky'),
        indigo: ramp('indigo'),

        // Semantic surfaces
        canvas: 'var(--canvas)',
        surface: 'var(--surface)',
      },
      animation: {
        'scan': 'scanner 2.5s ease-in-out infinite',
        'pulse-subtle': 'pulseSubtle 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'float-slow': 'floatSlow 8s ease-in-out infinite',
        'float-reverse': 'floatReverse 7s ease-in-out infinite',
        'shimmer': 'shimmer 2.5s infinite linear',
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'fade-up': 'fadeUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.25s ease-out forwards',
        'modal-pop': 'modalPop 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'radar': 'radarPing 2s cubic-bezier(0, 0, 0.2, 1) infinite',
        'glow': 'glowPulse 3s ease-in-out infinite',
        'gradient-shift': 'gradientShift 8s ease infinite',
      },
      keyframes: {
        scanner: {
          '0%, 100%': { transform: 'translateY(0%)', opacity: '0.8' },
          '50%': { transform: 'translateY(100%)', opacity: '1' },
        },
        pulseSubtle: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-14px) rotate(3deg)' },
        },
        floatReverse: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(12px) rotate(-3deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        modalPop: {
          '0%': { opacity: '0', transform: 'scale(0.92) translateY(12px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        radarPing: {
          '75%, 100%': { transform: 'scale(2)', opacity: '0' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 15px rgb(var(--c-brand-500) / 0.25)' },
          '50%': { boxShadow: '0 0 30px rgb(var(--c-brand-500) / 0.45)' },
        },
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        }
      }
    },
  },
  plugins: [],
}
