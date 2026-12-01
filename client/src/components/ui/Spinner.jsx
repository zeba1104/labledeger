import React from 'react';

const SIZES = { xs: 'w-3 h-3 border-[1.5px]', sm: 'w-3.5 h-3.5 border-2', md: 'w-5 h-5 border-2', lg: 'w-8 h-8 border-[3px]' };

/** Inherits the text colour. Wrap in text-brand-600 etc. to tint it. */
export default function Spinner({ size = 'md', className = '', label }) {
  return (
    <span
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block rounded-full border-current border-t-transparent animate-spin ${SIZES[size] || SIZES.md} ${className}`}
    />
  );
}

/** Full-area loading state for a page or panel. */
export function LoadingState({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-16 text-slate-500 ${className}`} role="status">
      <Spinner size="lg" className="text-brand-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

/** Grey shimmering block used as a placeholder while data loads. */
export function Skeleton({ className = '' }) {
  return <div className={`skeleton-shimmer rounded-lg ${className}`} aria-hidden="true" />;
}
