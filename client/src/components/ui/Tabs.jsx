import React, { useRef } from 'react';

/**
 * Underlined tabs.
 * tabs: [{ id, label, icon?, count? }]
 */
export function Tabs({ tabs, value, onChange, className = '' }) {
  const refs = useRef([]);
  const onKeyDown = (e, i) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" className={`flex items-center gap-1 border-b border-slate-200 overflow-x-auto ${className}`}>
      {tabs.map((t, i) => {
        const active = t.id === value;
        const Icon = t.icon;
        return (
          <button
            key={t.id}
            ref={(el) => (refs.current[i] = el)}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`relative -mb-px inline-flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-medium whitespace-nowrap border-b-2 transition-colors focus-visible:outline-none focus-visible:bg-slate-50 ${
              active ? 'border-brand-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            {Icon && <Icon className={`w-4 h-4 ${active ? 'text-brand-600' : 'text-slate-400'}`} aria-hidden="true" />}
            {t.label}
            {t.count !== undefined && (
              <span className={`ml-0.5 px-1.5 rounded text-[11px] tabular-nums ${active ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Segmented control (view toggles, small filters).
 * options: [{ value, label, icon? }]
 */
export function SegmentedControl({ options, value, onChange, size = 'md', className = '', ariaLabel }) {
  const h = size === 'sm' ? 'h-7 text-xs' : 'h-8 text-[13px]';
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 border border-slate-200 ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`inline-flex items-center gap-1.5 px-2.5 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${h} ${
              active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Filter chips (single select). Pass value '' for "All".
 * options: [{ value, label, count? }]
 */
export function FilterChips({ options, value, onChange, className = '', ariaLabel }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={`flex items-center gap-1.5 overflow-x-auto ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value || 'all'}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`h-7 px-2.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${
              active
                ? 'bg-slate-900 text-slate-50 border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            {o.label}
            {o.count !== undefined && <span className={`ml-1 tabular-nums ${active ? 'opacity-70' : 'text-slate-400'}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
