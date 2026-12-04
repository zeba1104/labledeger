import React from 'react';

/**
 * Top of every view: title, optional count, one-line description, actions on the right.
 * Keep to one primary action; others secondary.
 */
export default function PageHeader({ title, count, description, actions, eyebrow, className = '' }) {
  return (
    <div className={`flex flex-col md:flex-row md:items-end justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600 mb-1">
            {eyebrow}
          </p>
        )}
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">{title}</h1>
          {count !== undefined && count !== null && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200/70 tabular-nums">{count}</span>
          )}
        </div>
        {description && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 flex-shrink-0">{actions}</div>}
    </div>
  );
}

/** Filter / search bar that sits under the page header. */
export function Toolbar({ children, className = '' }) {
  return (
    <div className={`flex flex-col lg:flex-row lg:items-center gap-2.5 bg-white border border-slate-200 rounded-xl p-3 ${className}`}>
      {children}
    </div>
  );
}

/** Standard page wrapper: consistent padding and vertical rhythm. */
export function Page({ children, className = '' }) {
  return <div className={`p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto ${className}`}>{children}</div>;
}
