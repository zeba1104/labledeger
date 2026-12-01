import React from 'react';
import {
  TONE_CLASSES, TONE_DOT, sampleStatusTone, roleTone, getExpiryInfo,
} from '../../lib/statusStyles';

const SIZES = {
  sm: 'text-[11px] px-1.5 py-0.5 gap-1',
  md: 'text-xs px-2 py-0.5 gap-1.5',
};

/**
 * Badge: small tinted label.
 *  tone: neutral | brand | success | warning | danger | info | purple
 *  dot:  show a coloured dot before the text
 *  icon: optional lucide icon component
 */
export default function Badge({ tone = 'neutral', size = 'md', dot = false, icon: Icon, className = '', children, ...rest }) {
  return (
    <span
      className={`inline-flex items-center font-medium rounded-md border whitespace-nowrap ${TONE_CLASSES[tone] || TONE_CLASSES.neutral} ${SIZES[size] || SIZES.md} ${className}`}
      {...rest}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${TONE_DOT[tone] || TONE_DOT.neutral}`} aria-hidden="true" />}
      {Icon && <Icon className="w-3 h-3 flex-shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Sample status chip (Stored, In Transit, Quarantined, Depleted, Disposed). */
export function StatusBadge({ status, size = 'md', className = '' }) {
  return (
    <Badge tone={sampleStatusTone(status)} size={size} dot className={className}>
      {status || 'Unknown'}
    </Badge>
  );
}

/** Role chip (Admin, Researcher, Technician, Viewer). */
export function RoleBadge({ role, size = 'md', className = '', label }) {
  return (
    <Badge tone={roleTone(role)} size={size} className={className}>
      {label || role}
    </Badge>
  );
}

/**
 * Expiry indicator. Expired and soon-to-expire samples get a coloured chip;
 * anything further out is shown as quiet text.
 */
export function ExpiryBadge({ expiryDate, size = 'sm', className = '' }) {
  const info = getExpiryInfo(expiryDate);
  if (!info) return null;
  if (info.tone === 'neutral') {
    return <span className={`text-xs text-slate-500 whitespace-nowrap ${className}`}>{info.label}</span>;
  }
  return (
    <Badge tone={info.tone} size={size} className={className}>
      {info.isExpired ? 'Expired' : info.label}
    </Badge>
  );
}

/** Just the dot (legends, compact lists). */
export function Dot({ tone = 'neutral', className = '' }) {
  return <span className={`inline-block w-2 h-2 rounded-full ${TONE_DOT[tone] || TONE_DOT.neutral} ${className}`} aria-hidden="true" />;
}
