import React from 'react';
import { FlaskConical } from 'lucide-react';
import { Spinner } from '../ui';

const SIZES = {
  sm: { mark: 'w-9 h-9 rounded-lg', icon: 'w-[18px] h-[18px]', spinner: 'sm', title: 'text-[13px]', gap: 'gap-3' },
  default: { mark: 'w-11 h-11 rounded-xl', icon: 'w-5 h-5', spinner: 'md', title: 'text-sm', gap: 'gap-4' },
  lg: { mark: 'w-14 h-14 rounded-2xl', icon: 'w-7 h-7', spinner: 'md', title: 'text-[15px]', gap: 'gap-5' },
};

/**
 * Loading screen: LabLedger mark, a brand-red spinner and a short status line.
 * Props: text, subtext, size ('sm' | 'default' | 'lg').
 * The spinner is hidden under prefers-reduced-motion; the text still says what is happening.
 */
export default function ChemicalMixingLoader({
  text = 'Loading LabLedger',
  subtext = 'Fetching your samples and storage',
  size = 'default',
}) {
  const s = SIZES[size] || SIZES.default;

  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 select-none ${s.gap}`}
      role="status"
      aria-live="polite"
    >
      <span className={`${s.mark} bg-brand-600 text-white flex items-center justify-center`} aria-hidden="true">
        <FlaskConical className={s.icon} />
      </span>

      <Spinner size={s.spinner} className="text-brand-600 motion-reduce:hidden" />

      <div className="space-y-1 max-w-sm">
        <p className={`${s.title} font-medium text-slate-900`}>{text}</p>
        {subtext && <p className="text-xs text-slate-500">{subtext}</p>}
      </div>
    </div>
  );
}
