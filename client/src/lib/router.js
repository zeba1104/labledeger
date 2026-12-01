/**
 * Minimal URL routing for LabLedger (no extra library).
 *
 *   /                         → dashboard
 *   /samples, /storage, …     → that view
 *   /samples/LAB-2026-0042    → full-page sample view (shareable direct link)
 *
 * Uses the History API, so browser back/forward work. The dev server (Vite) and
 * the Vercel rewrite both serve index.html for every path, so deep links load.
 */
import { useCallback, useEffect, useState } from 'react';

export const VIEWS = ['dashboard', 'samples', 'storage', 'transfers', 'experiments', 'audit', 'team', 'settings'];

export function parsePath(pathname) {
  const parts = String(pathname || '/')
    .split('/')
    .filter(Boolean)
    .map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  if (parts.length === 0) return { view: 'dashboard', params: {} };
  if (parts[0] === 'samples' && parts[1]) return { view: 'sample', params: { sampleId: parts[1] } };
  if (parts.length === 1 && VIEWS.includes(parts[0])) return { view: parts[0], params: {} };
  return { view: 'dashboard', params: {}, unknown: true };
}

export function pathFor(view, params = {}) {
  if (view === 'sample' && params.sampleId) return `/samples/${encodeURIComponent(params.sampleId)}`;
  if (!view || view === 'dashboard') return '/';
  return `/${view}`;
}

/** Absolute link to a sample, for "Copy link" and sharing. */
export function sampleUrl(sampleId) {
  return `${window.location.origin}${pathFor('sample', { sampleId })}`;
}

/**
 * Reads a sample ID out of whatever a scanner or a user pasted:
 *   - the new QR link      https://…/samples/LAB-2026-0042
 *   - older JSON codes     {"id":"LAB-2026-0042", …}
 *   - older text codes     "LAB-2026-0001: Whole Blood EDTA (Position A1)"
 *   - a plain ID           lab-2026-0042
 * Returns the ID in upper case, or '' when nothing usable is found.
 */
export function parseScannedCode(input) {
  const text = String(input || '').trim();
  if (!text) return '';
  // Link to a sample page (any host)
  const fromPath = /\/samples\/([^/?#\s]+)/i.exec(text);
  if (fromPath) {
    try { return decodeURIComponent(fromPath[1]).trim().toUpperCase(); } catch { return fromPath[1].toUpperCase(); }
  }
  // Older JSON payload
  if (text.startsWith('{')) {
    try {
      const obj = JSON.parse(text);
      if (obj && (obj.id || obj.sampleId)) return String(obj.id || obj.sampleId).trim().toUpperCase();
    } catch { /* not JSON, fall through */ }
  }
  // "LAB-2026-0001: name…" or just the ID
  return text.split(/[\s:]/)[0].trim().toUpperCase();
}

/**
 * [route, navigate]
 *   route:    { view, params }
 *   navigate: (view, params?, { replace? }) => void
 */
export function useRoute() {
  const [route, setRoute] = useState(() => {
    const r = parsePath(window.location.pathname);
    // Unknown paths fall back to the dashboard without adding a history entry
    if (r.unknown) window.history.replaceState(window.history.state, '', '/');
    return r;
  });

  useEffect(() => {
    const onPop = () => setRoute(parsePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((view, params = {}, { replace = false } = {}) => {
    const path = pathFor(view, params);
    if (path !== window.location.pathname) {
      if (replace) window.history.replaceState(null, '', path);
      else window.history.pushState(null, '', path);
      window.scrollTo(0, 0);
    }
    setRoute(parsePath(path));
  }, []);

  return [route, navigate];
}
