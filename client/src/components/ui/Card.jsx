import React from 'react';
import { TONE_TILE } from '../../lib/statusStyles';

const PADDING = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' };

/**
 * Card: white (dark: surface) panel with a hairline border.
 *  interactive: hover lift for clickable cards (renders a <button> when onClick is set)
 */
export default function Card({ as, padding = 'md', interactive = false, className = '', children, onClick, ...rest }) {
  const Tag = as || (onClick ? 'button' : 'div');
  const clickable = interactive || Boolean(onClick);
  return (
    <Tag
      onClick={onClick}
      type={Tag === 'button' ? 'button' : undefined}
      className={`bg-white border border-slate-200 rounded-xl ${PADDING[padding] ?? PADDING.md} ${
        clickable
          ? 'text-left w-full transition-all hover:border-slate-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70'
          : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Header row for a Card with padding="none". */
export function CardHeader({ title, description, icon: Icon, iconTone = 'neutral', actions, className = '', border = true }) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 ${border ? 'border-b border-slate-100' : ''} ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${TONE_TILE[iconTone] || TONE_TILE.neutral}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-slate-900 truncate">{title}</h3>
          {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 flex-shrink-0">{actions}</div>}
    </div>
  );
}

/** Small metric card (label, big number, sub-text, optional progress bar). */
export function StatCard({ label, value, sub, icon: Icon, onClick, bar, barTone = 'bg-brand-500', className = '' }) {
  return (
    <Card padding="none" onClick={onClick} className={`p-4 sm:p-5 ${className}`}>
      <div className="flex items-center justify-between text-slate-500">
        <span className="text-[13px] font-medium">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-slate-400" aria-hidden="true" />}
      </div>
      <div className="mt-2 text-[28px] leading-none font-semibold tracking-tight text-slate-900 tabular-nums">{value}</div>
      {sub && <div className="mt-2 text-xs text-slate-500">{sub}</div>}
      {typeof bar === 'number' && (
        <div className="mt-3 h-1 rounded-full bg-slate-100 overflow-hidden">
          <div className={`h-full rounded-full stage-progress-fill ${barTone}`} style={{ width: `${Math.max(0, Math.min(bar, 100))}%` }} />
        </div>
      )}
    </Card>
  );
}

/** Label / value pair used in detail grids. */
export function DataItem({ label, children, className = '', mono = false }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`mt-0.5 text-[13px] text-slate-900 break-words ${mono ? 'font-mono' : 'font-medium'}`}>{children ?? '—'}</dd>
    </div>
  );
}
