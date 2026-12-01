import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { TONE_TILE } from '../../lib/statusStyles';

const SIZES = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
  full: 'sm:max-w-6xl',
};

// Side-panel widths (variant="drawer")
const DRAWER_SIZES = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-xl',
  xl: 'sm:max-w-3xl',
  full: 'sm:max-w-5xl',
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open modals, newest last. Only the top one reacts to Escape / Tab.
const modalStack = [];

/**
 * Modal: the one dialog frame for the whole app.
 *  - Escape closes it (only the top-most modal when several are open)
 *  - Focus moves inside on open, is trapped while open, and returns on close
 *  - Page scroll is locked while open
 *  - Slides up as a sheet on phones, centred card on larger screens
 *
 * Props: open, onClose, title, description, eyebrow, icon (lucide component),
 * iconTone, headerExtra (badges under the title), headerActions (buttons beside close),
 * footer, size (sm|md|lg|xl|full), bodyClassName, closeOnBackdrop, initialFocusRef,
 * variant ('dialog' = centred card, 'drawer' = full-height panel sliding in from the right).
 */
export default function Modal({
  open,
  onClose,
  title,
  description,
  eyebrow,
  icon: Icon,
  iconTone = 'brand',
  headerExtra,
  headerActions,
  footer,
  size = 'md',
  bodyClassName = 'px-5 sm:px-6 py-5',
  closeOnBackdrop = true,
  closeOnEscape = true,
  initialFocusRef,
  variant = 'dialog',
  children,
  className = '',
}) {
  const isDrawer = variant === 'drawer';
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const token = {};
    modalStack.push(token);
    const previouslyFocused = document.activeElement;

    const focusFirst = () => {
      const root = dialogRef.current;
      if (!root) return;
      // Prefer an explicit target, then the first form field in the body.
      // Otherwise focus the dialog itself (not the close button, which would
      // show a focus ring around the X and invite an accidental close).
      const target =
        initialFocusRef?.current ||
        root.querySelector('[data-autofocus]') ||
        root.querySelector('[data-modal-body] input:not([type="hidden"]):not([disabled]), [data-modal-body] select:not([disabled]), [data-modal-body] textarea:not([disabled])');
      (target || root).focus({ preventScroll: true });
    };
    const raf = requestAnimationFrame(focusFirst);

    const onKeyDown = (e) => {
      if (modalStack[modalStack.length - 1] !== token) return;
      if (e.key === 'Escape' && closeOnEscape) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key === 'Tab') {
        const root = dialogRef.current;
        if (!root) return;
        const items = [...root.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!items.length) { e.preventDefault(); return; }
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    // Capture phase so the top modal handles Escape before any page-level listener.
    window.addEventListener('keydown', onKeyDown, true);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
      const i = modalStack.indexOf(token);
      if (i >= 0) modalStack.splice(i, 1);
      if (modalStack.length === 0) document.body.style.overflow = prevOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open, closeOnEscape, initialFocusRef]);

  if (!open) return null;

  return createPortal(
    <div className={`fixed inset-0 z-[1300] flex ${isDrawer ? 'justify-end' : 'items-end sm:items-center justify-center sm:p-4'}`} role="presentation">
      <div
        className={`absolute inset-0 animate-fade-in ${isDrawer ? 'bg-ink-950/35' : 'bg-ink-950/55 backdrop-blur-[2px]'}`}
        aria-hidden="true"
        onMouseDown={closeOnBackdrop ? () => onCloseRef.current?.() : undefined}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={
          isDrawer
            ? `relative h-full w-full ${DRAWER_SIZES[size] || DRAWER_SIZES.lg} flex flex-col bg-white border-l border-slate-200 shadow-2xl animate-drawer-in focus:outline-none ${className}`
            : `relative w-full ${SIZES[size] || SIZES.md} max-h-[92vh] flex flex-col bg-white border border-slate-200 shadow-xl rounded-t-2xl sm:rounded-2xl animate-modal-pop focus:outline-none ${className}`
        }
      >
        {(title || Icon || eyebrow) && (
          <div className="flex items-start gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 flex-shrink-0">
            {Icon && (
              <span className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${TONE_TILE[iconTone] || TONE_TILE.brand}`}>
                <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              {eyebrow && <p className="text-xs font-medium text-slate-500 mb-0.5">{eyebrow}</p>}
              {title && (
                <h2 id={titleId} className="text-base font-semibold text-slate-900 leading-snug">
                  {title}
                </h2>
              )}
              {description && (
                <p id={descId} className="text-[13px] text-slate-500 mt-0.5">
                  {description}
                </p>
              )}
              {headerExtra && <div className="mt-2 flex flex-wrap items-center gap-1.5">{headerExtra}</div>}
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0 -mr-1.5 -mt-1">
              {headerActions}
              <button
                type="button"
                onClick={() => onCloseRef.current?.()}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div data-modal-body className={`flex-1 min-h-0 overflow-y-auto ${bodyClassName}`}>{children}</div>

        {footer && (
          <div className={`px-5 sm:px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-end gap-2 flex-shrink-0 ${isDrawer ? '' : 'rounded-b-2xl'}`}>
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/**
 * Drawer: a full-height side panel that slides in from the right.
 * Same props and behaviour as Modal (Escape, focus trap, scroll lock).
 * Use it for detail views and longer forms where the page behind should stay in context.
 */
export function Drawer(props) {
  return <Modal size="lg" {...props} variant="drawer" />;
}
