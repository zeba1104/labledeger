import React from 'react';

/** Shown when a list has nothing to display. An invitation, not an apology. */
export default function EmptyState({ icon: Icon, title, description, action, className = '', compact = false }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'py-8 px-4' : 'py-14 px-6'} ${className}`}>
      {Icon && (
        <span className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
      )}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="text-[13px] text-slate-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Inline alert box (errors, warnings, info) inside forms and panels. */
export function Alert({ tone = 'danger', icon: Icon, title, children, className = '', action }) {
  const tones = {
    danger: 'bg-danger-50 border-danger-200 text-danger-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    info: 'bg-sky-50 border-sky-200 text-sky-800',
    neutral: 'bg-slate-50 border-slate-200 text-slate-700',
  };
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[13px] ${tones[tone] || tones.neutral} ${className}`}>
      {Icon && <Icon className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />}
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
      </div>
      {action}
    </div>
  );
}
