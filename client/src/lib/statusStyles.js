/**
 * One place for every status / role / type colour in LabLedger.
 * Components should never hand-pick colours for these; use the tone names below
 * with <Badge tone=…> or the helpers in this file.
 *
 * Tones resolve through the theme palette, so they work in light and dark mode.
 */

// Badge tone → classes (tinted background, readable text, subtle border)
export const TONE_CLASSES = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  brand: 'bg-brand-50 text-brand-700 border-brand-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-danger-50 text-danger-700 border-danger-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

// Small solid dot for each tone (status dots, legends)
export const TONE_DOT = {
  neutral: 'bg-slate-400',
  brand: 'bg-brand-500',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-danger-500',
  info: 'bg-sky-500',
  purple: 'bg-purple-500',
};

// Thin progress bars / accents
export const TONE_BAR = {
  neutral: 'bg-slate-400',
  brand: 'bg-brand-500',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-danger-500',
  info: 'bg-sky-500',
  purple: 'bg-purple-500',
};

// Icon tiles (icon inside a soft square)
export const TONE_TILE = {
  neutral: 'bg-slate-100 text-slate-600',
  brand: 'bg-brand-50 text-brand-600',
  success: 'bg-emerald-50 text-emerald-600',
  warning: 'bg-amber-50 text-amber-600',
  danger: 'bg-danger-50 text-danger-600',
  info: 'bg-sky-50 text-sky-600',
  purple: 'bg-purple-50 text-purple-600',
};

/* ---------------- Sample status ---------------- */
export const SAMPLE_STATUSES = ['Stored', 'In Transit', 'Quarantined', 'Depleted', 'Disposed'];

export const SAMPLE_STATUS_TONE = {
  Stored: 'success',
  'In Transit': 'warning',
  Quarantined: 'danger',
  Depleted: 'neutral',
  Disposed: 'neutral',
};

export const sampleStatusTone = (status) => SAMPLE_STATUS_TONE[status] || 'neutral';

/* ---------------- Roles ---------------- */
export const ROLE_TONE = {
  Admin: 'brand',
  Researcher: 'purple',
  Technician: 'warning',
  Viewer: 'info',
};

export const roleTone = (role) => ROLE_TONE[role] || 'neutral';

/* ---------------- Transfers ---------------- */
export const TRANSFER_STATUS_TONE = {
  Completed: 'success',
  Approved: 'success',
  Pending: 'warning',
  'Pending Approval': 'warning',
  Rejected: 'danger',
};

export const transferStatusTone = (status) => TRANSFER_STATUS_TONE[status] || 'neutral';

/* ---------------- Experiments ---------------- */
export const EXPERIMENT_STATUS_TONE = {
  Completed: 'success',
  'In Progress': 'info',
  Planned: 'neutral',
  Failed: 'danger',
};

export const experimentStatusTone = (status) => EXPERIMENT_STATUS_TONE[status] || 'neutral';

/* ---------------- Audit actions ---------------- */
export function auditActionTone(action = '') {
  const a = String(action).toUpperCase();
  if (a.includes('DELETE') || a.includes('DISPOS') || a.includes('REJECT')) return 'danger';
  if (a.includes('APPROV')) return 'success';
  if (a.includes('CREATE') || a.includes('REGISTER') || a.includes('ENROLL')) return 'success';
  if (a.includes('TRANSFER') || a.includes('MOVE') || a.includes('APPROV')) return 'warning';
  if (a.includes('UPDATE') || a.includes('EDIT') || a.includes('ROLE') || a.includes('SETTING')) return 'info';
  if (a.includes('ALERT') || a.includes('EXPIR')) return 'warning';
  if (a.includes('EXPERIMENT')) return 'purple';
  return 'neutral';
}

/* ---------------- Sample types (storage grid swatches, type chips) ---------------- */
export const SAMPLE_TYPE_TONE = {
  Blood: 'brand',
  Plasma: 'brand',
  Serum: 'warning',
  Urine: 'warning',
  DNA: 'info',
  RNA: 'info',
  Proteins: 'purple',
  Tissue: 'purple',
  'Biopsy Core': 'purple',
  'Cell Culture': 'success',
  Enzyme: 'neutral',
  Saliva: 'info',
};

export const sampleTypeTone = (type) => SAMPLE_TYPE_TONE[type] || 'neutral';

// Solid swatches for occupied storage slots (white text sits on these)
export const SAMPLE_TYPE_SWATCH = {
  Blood: 'bg-brand-600',
  Plasma: 'bg-rose-500',
  Serum: 'bg-amber-500',
  Urine: 'bg-amber-600',
  DNA: 'bg-sky-600',
  RNA: 'bg-indigo-500',
  Proteins: 'bg-purple-500',
  Tissue: 'bg-purple-600',
  'Biopsy Core': 'bg-purple-400',
  'Cell Culture': 'bg-emerald-600',
  Enzyme: 'bg-cyan-600',
  Saliva: 'bg-blue-500',
};

// Same colours as SAMPLE_TYPE_SWATCH, as palette variable names, for the 3D views
// (three.js can't read Tailwind classes, so it reads the CSS variables instead).
export const SAMPLE_TYPE_COLOR_VAR = {
  Blood: '--c-brand-600',
  Plasma: '--c-rose-500',
  Serum: '--c-amber-500',
  Urine: '--c-amber-600',
  DNA: '--c-sky-600',
  RNA: '--c-indigo-500',
  Proteins: '--c-purple-500',
  Tissue: '--c-purple-600',
  'Biopsy Core': '--c-purple-400',
  'Cell Culture': '--c-emerald-600',
  Enzyme: '--c-cyan-600',
  Saliva: '--c-blue-500',
};

// Fallback uses the fixed `ink` grey so white slot text stays readable in dark mode too
export const sampleTypeSwatch = (type) => SAMPLE_TYPE_SWATCH[type] || 'bg-ink-500';

/* ---------------- Expiry ---------------- */
/**
 * Whole-day difference between today and the expiry date (UTC days, so time zones
 * don't shift a sample across midnight).
 * Returns null when there is no expiry date.
 */
export function getExpiryInfo(expiryDate, soonDays = 7) {
  if (!expiryDate) return null;
  const expiry = new Date(expiryDate);
  if (Number.isNaN(expiry.getTime())) return null;
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const day = Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth(), expiry.getUTCDate());
  const days = Math.round((day - today) / 86400000);
  const isExpired = days < 0;
  const isExpiringSoon = !isExpired && days <= soonDays;
  const formattedDate = expiry.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const shortDate = expiry.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  let label;
  if (isExpired) label = `Expired ${Math.abs(days)}d ago`;
  else if (days === 0) label = 'Expires today';
  else if (isExpiringSoon) label = `Expires in ${days}d`;
  else label = `Expires ${shortDate}`;
  const tone = isExpired ? 'danger' : isExpiringSoon ? 'warning' : 'neutral';
  return { days, isExpired, isExpiringSoon, formattedDate, shortDate, label, tone };
}

/* ---------------- Misc ---------------- */
export function initials(name = '') {
  const parts = String(name).replace(/^(Dr\.?|Prof\.?)\s+/i, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  return parts.slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

export function formatDate(value, opts = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', opts);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}
