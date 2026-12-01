/**
 * Shared 3D foundation for LabLedger (three.js via @react-three/fiber).
 *
 * - Canvas3D:      WebGL check with a 2D fallback, capped pixel ratio, render-on-demand
 * - StudioLights:  soft, neutral lighting that works in light and dark mode
 * - useSceneColors: theme colours read from the CSS palette variables
 * - useReducedMotion / useDamped: motion helpers that respect the OS setting
 *
 * Everything in this folder is loaded lazily, so three.js is only downloaded
 * on pages that actually show 3D.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTheme } from '../../context/ThemeContext';
import { SAMPLE_TYPE_COLOR_VAR } from '../../lib/statusStyles';

/* ---------------- capability + preference checks ---------------- */

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return undefined;
    const on = (e) => setReduced(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/* ---------------- theme colours ---------------- */

const readVar = (name) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `rgb(${v.split(/\s+/).join(',')})` : '#94a3b8';
};

/** Colours for materials, re-read whenever the theme changes. */
export function useSceneColors() {
  const { theme } = useTheme();
  return useMemo(() => {
    const isDark = theme === 'dark';
    return {
      isDark,
      brand: readVar('--c-brand-600'),
      brandLight: readVar('--c-brand-400'),
      n50: readVar('--c-neutral-50'),
      n100: readVar('--c-neutral-100'),
      n200: readVar('--c-neutral-200'),
      n300: readVar('--c-neutral-300'),
      n400: readVar('--c-neutral-400'),
      n500: readVar('--c-neutral-500'),
      n700: readVar('--c-neutral-700'),
      n900: readVar('--c-neutral-900'),
      // Cabinet / box plastics: light grey in light mode, slate in dark mode
      body: isDark ? '#3a4a63' : '#f1f5f9',
      bodyEdge: isDark ? '#46566f' : '#e2e8f0',
      interior: isDark ? '#0f172a' : '#e2e8f0',
      glass: isDark ? '#cbd5e1' : '#94a3b8',
      success: readVar('--c-emerald-500'),
      warning: readVar('--c-amber-500'),
      danger: readVar('--c-danger-500'),
      typeColor: (type) => readVar(SAMPLE_TYPE_COLOR_VAR[type] || '--c-neutral-500'),
    };
    // theme is the only input; CSS variables change with it
  }, [theme]);
}

/* ---------------- canvas + lights ---------------- */

/**
 * Canvas3D: renders `fallback` when WebGL isn't available.
 * frameloop: 'demand' (default) renders only when something changes.
 */
export function Canvas3D({ children, fallback = null, camera, frameloop = 'demand', className = 'relative w-full h-full', ariaLabel, role = 'img', canvasProps = {} }) {
  const [ok] = useState(hasWebGL);
  if (!ok) return fallback;
  // className must give the wrapper a real size (e.g. "absolute inset-0" or "w-full h-full"):
  // the WebGL canvas fills it.
  return (
    <div className={className} role={role} aria-label={ariaLabel}>
      <Canvas
        dpr={[1, 1.75]}
        frameloop={frameloop}
        camera={camera}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        {...canvasProps}
      >
        {children}
      </Canvas>
    </div>
  );
}

export function StudioLights({ isDark }) {
  return (
    <>
      <ambientLight intensity={isDark ? 0.55 : 0.75} />
      <hemisphereLight args={[isDark ? '#cbd5e1' : '#ffffff', isDark ? '#0b1120' : '#e2e8f0', isDark ? 0.55 : 0.6]} />
      <directionalLight position={[4, 9, 6]} intensity={isDark ? 1.15 : 1.35} />
      <directionalLight position={[-6, 4, -4]} intensity={isDark ? 0.35 : 0.4} />
    </>
  );
}

/* ---------------- motion helper ---------------- */

/**
 * Smoothly moves a number towards `target` (critically-damped feel) and keeps
 * requesting frames until it settles, so it works with frameloop="demand".
 * With reduced motion it jumps straight to the target.
 */
export function useDamped(target, { speed = 8, reduced = false } = {}) {
  const value = useRef(target);
  const { invalidate } = useThree();
  useEffect(() => { invalidate(); }, [target, invalidate]);
  useFrame((_, delta) => {
    if (reduced) { value.current = target; return; }
    const diff = target - value.current;
    if (Math.abs(diff) < 0.0005) { value.current = target; return; }
    value.current += diff * (1 - Math.exp(-speed * Math.min(delta, 0.05)));
    invalidate();
  });
  return value;
}

/** Sets the page cursor while hovering a 3D object. */
export function useHoverCursor(active) {
  useEffect(() => {
    if (!active) return undefined;
    document.body.style.cursor = 'pointer';
    return () => { document.body.style.cursor = ''; };
  }, [active]);
}
