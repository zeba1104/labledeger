import React, { forwardRef, useId } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

export const inputBase =
  'w-full rounded-lg border bg-white text-[13px] text-slate-900 placeholder:text-slate-400 transition-colors ' +
  'hover:border-slate-300 focus:outline-none focus:ring-4 ' +
  'disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed';

const stateCls = (invalid) =>
  invalid
    ? 'border-danger-400 focus:border-danger-500 focus:ring-danger-500/10'
    : 'border-slate-200 focus:border-slate-400 focus:ring-slate-400/20';

/**
 * Field: label + control + hint/error.
 * Pass the control as children; Field wires the id and aria attributes for you
 * when the child is one of Input / Select / Textarea.
 */
export function Field({ label, hint, error, required, optional, htmlFor, className = '', labelAction, children }) {
  const autoId = useId();
  const id = htmlFor || autoId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const isOurControl = React.isValidElement(children) && typeof children.type !== 'string';
  const child = React.isValidElement(children)
    ? React.cloneElement(children, {
        id: children.props.id || id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        // `invalid` is a prop of Input/Select/Textarea only; never pass it to native tags
        ...(isOurControl ? { invalid: children.props.invalid ?? Boolean(error) } : {}),
      })
    : children;

  return (
    <div className={className}>
      {(label || labelAction) && (
        <div className="flex items-center justify-between gap-2 mb-1.5">
          {label && (
            <label htmlFor={id} className="block text-[13px] font-medium text-slate-700">
              {label}
              {required && <span className="text-danger-600 ml-0.5" aria-hidden="true">*</span>}
              {optional && <span className="ml-1 font-normal text-slate-400">(optional)</span>}
            </label>
          )}
          {labelAction}
        </div>
      )}
      {child}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-danger-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ invalid, icon: Icon, className = '', size = 'md', ...rest }, ref) {
  const h = size === 'sm' ? 'h-8' : 'h-9';
  if (Icon) {
    return (
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
        <input ref={ref} className={`${inputBase} ${stateCls(invalid)} ${h} pl-9 pr-3 ${className}`} {...rest} />
      </div>
    );
  }
  return <input ref={ref} className={`${inputBase} ${stateCls(invalid)} ${h} px-3 ${className}`} {...rest} />;
});

export const Textarea = forwardRef(function Textarea({ invalid, className = '', rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={`${inputBase} ${stateCls(invalid)} px-3 py-2 leading-relaxed resize-y ${className}`} {...rest} />;
});

export const Select = forwardRef(function Select({ invalid, className = '', size = 'md', children, ...rest }, ref) {
  const h = size === 'sm' ? 'h-8' : 'h-9';
  return (
    <div className="relative">
      <select ref={ref} className={`${inputBase} ${stateCls(invalid)} ${h} pl-3 pr-8 appearance-none cursor-pointer ${className}`} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
    </div>
  );
});

/** Search box with a clear button. */
export const SearchInput = forwardRef(function SearchInput({ value, onChange, onClear, placeholder = 'Search…', className = '', size = 'md', ...rest }, ref) {
  const h = size === 'sm' ? 'h-8' : 'h-9';
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`${inputBase} ${stateCls(false)} ${h} pl-9 pr-8 [&::-webkit-search-cancel-button]:hidden`}
        {...rest}
      />
      {value ? (
        <button
          type="button"
          onClick={() => (onClear ? onClear() : onChange?.({ target: { value: '' } }))}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-600"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : null}
    </div>
  );
});

/** Checkbox with label. */
export function Checkbox({ label, description, className = '', ...rest }) {
  return (
    <label className={`flex items-start gap-2.5 cursor-pointer select-none ${className}`}>
      <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[rgb(var(--c-brand-600))]" {...rest} />
      <span>
        <span className="block text-[13px] text-slate-700">{label}</span>
        {description && <span className="block text-xs text-slate-500 mt-0.5">{description}</span>}
      </span>
    </label>
  );
}
