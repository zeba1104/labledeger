import React from 'react';
import { FlaskConical } from 'lucide-react';
import { initials } from '../../lib/statusStyles';

/** LabLedger mark + wordmark. */
export default function Logo({ subtitle = 'Sample logbook', showText = true, size = 'md', className = '' }) {
  const box = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const icon = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className={`${box} rounded-lg bg-brand-600 flex items-center justify-center text-white flex-shrink-0`}>
        <FlaskConical className={icon} aria-hidden="true" />
      </span>
      {showText && (
        <span className="text-left">
          <span className="block font-bold text-[17px] leading-tight text-slate-900 tracking-tight">LabLedger</span>
          {subtitle && <span className="block text-[11px] text-slate-500 leading-tight">{subtitle}</span>}
        </span>
      )}
    </span>
  );
}

/** Initials avatar. */
export function Avatar({ name, size = 'md', className = '' }) {
  const s = { sm: 'w-6 h-6 text-[10px]', md: 'w-8 h-8 text-xs', lg: 'w-10 h-10 text-sm' }[size] || 'w-8 h-8 text-xs';
  return (
    <span className={`${s} rounded-full bg-brand-100 text-brand-800 font-semibold inline-flex items-center justify-center flex-shrink-0 ${className}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
