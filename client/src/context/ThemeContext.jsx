import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const STORAGE_KEY = 'labledger_theme';
const ThemeContext = createContext(null);

function readInitialTheme() {
  // index.html already resolved the theme before first paint; trust the DOM.
  const attr = document.documentElement.getAttribute('data-theme');
  return attr === 'dark' ? 'dark' : 'light';
}

function hasSavedPreference() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'light' || v === 'dark';
  } catch {
    return false;
  }
}

function applyThemeToDom(theme) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f8fafc');
}

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitialTheme);

  // Follow the OS setting until the user picks a theme explicitly.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const onChange = (e) => {
      if (hasSavedPreference()) return;
      const next = e.matches ? 'dark' : 'light';
      applyThemeToDom(next);
      setThemeState(next);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  /**
   * Switch theme. When an origin element/event is passed, the new theme is revealed
   * as a circle expanding from that point (View Transitions API). Browsers without
   * the API get a smooth colour cross-fade; reduced-motion users get an instant swap.
   */
  const setTheme = useCallback((next, origin) => {
    if (next !== 'light' && next !== 'dark') return;
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked */ }

    const commit = () => {
      // DOM first, so components that read CSS variables while re-rendering
      // (the 3D scenes) already see the new theme's colours.
      applyThemeToDom(next);
      flushSync(() => setThemeState(next));
    };

    if (prefersReducedMotion()) {
      commit();
      return;
    }

    if (typeof document.startViewTransition === 'function') {
      // Centre of the reveal: the toggle that was clicked, else top-right corner.
      let x = window.innerWidth - 40;
      let y = 40;
      const el = origin?.currentTarget ?? origin;
      if (el?.getBoundingClientRect) {
        const r = el.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

      const transition = document.startViewTransition(commit);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            {
              duration: 700,
              easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => { /* transition skipped; theme is already applied */ });
      return;
    }

    // Fallback: cross-fade every colour for one beat.
    const root = document.documentElement;
    root.classList.add('theme-fading');
    commit();
    window.setTimeout(() => root.classList.remove('theme-fading'), 450);
  }, []);

  const toggleTheme = useCallback(
    (origin) => setTheme(theme === 'dark' ? 'light' : 'dark', origin),
    [theme, setTheme]
  );

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}
