import React, { forwardRef } from 'react';
import Spinner from './Spinner';

const BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ' +
  'disabled:opacity-50 disabled:pointer-events-none select-none';

const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 font-semibold',
  secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-danger-600 text-white hover:bg-danger-700 font-semibold',
  'danger-ghost': 'text-danger-600 hover:bg-danger-50',
  link: 'text-brand-700 hover:text-brand-800 hover:underline underline-offset-2 px-0 h-auto',
};

const SIZES = {
  xs: 'h-7 px-2.5 text-xs',
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-3.5 text-[13px]',
  lg: 'h-10 px-4 text-sm',
};

const ICON_SIZES = { xs: 'w-3.5 h-3.5', sm: 'w-3.5 h-3.5', md: 'w-4 h-4', lg: 'w-4 h-4' };
// Link buttons keep the text size but drop height and padding
const LINK_SIZES = { xs: 'text-xs', sm: 'text-xs', md: 'text-[13px]', lg: 'text-sm' };

/**
 * Button
 *  variant: primary | secondary | ghost | danger | danger-ghost | link
 *  size:    xs | sm | md | lg
 *  icon / iconRight: a lucide icon component (e.g. icon={Plus})
 *  loading: shows a spinner and disables the button
 * Use one primary button per view; everything else is secondary or ghost.
 */
const Button = forwardRef(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, iconRight: IconRight, loading = false, fullWidth = false, className = '', children, type = 'button', disabled, ...rest },
  ref
) {
  const iconCls = `${ICON_SIZES[size] || ICON_SIZES.md} flex-shrink-0`;
  const iconTint = variant === 'secondary' ? ' text-slate-500' : '';
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${BASE} ${VARIANTS[variant] || VARIANTS.secondary} ${variant === 'link' ? LINK_SIZES[size] || LINK_SIZES.md : SIZES[size] || SIZES.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading ? <Spinner size="sm" /> : Icon ? <Icon className={iconCls + iconTint} aria-hidden="true" /> : null}
      {children}
      {IconRight && !loading ? <IconRight className={iconCls} aria-hidden="true" /> : null}
    </button>
  );
});

export default Button;

const ICON_BUTTON_SIZES = { xs: 'h-7 w-7', sm: 'h-8 w-8', md: 'h-9 w-9' };

/** Square icon-only button. `label` is required (used for aria-label and tooltip). */
export const IconButton = forwardRef(function IconButton(
  { icon: Icon, label, variant = 'ghost', size = 'sm', className = '', type = 'button', ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={`${BASE} ${VARIANTS[variant] || VARIANTS.ghost} ${ICON_BUTTON_SIZES[size] || ICON_BUTTON_SIZES.sm} ${className}`}
      {...rest}
    >
      <Icon className={size === 'md' ? 'w-[18px] h-[18px]' : 'w-4 h-4'} aria-hidden="true" />
    </button>
  );
});
