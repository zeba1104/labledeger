import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';

/**
 * Toasts and confirm dialogs, replacing window.alert() / window.confirm().
 *
 *   const toast = useToast();
 *   toast({ title: 'Sample saved', tone: 'success' });
 *   toast.error('Could not delete sample', err.message);
 *
 *   const confirm = useConfirm();
 *   if (await confirm({ title: 'Delete LAB-2026-0001?', description: 'This can't be undone.', confirmLabel: 'Delete', tone: 'danger' })) { … }
 */
const FeedbackContext = createContext(null);

const TOAST_STYLE = {
  success: { icon: CheckCircle2, cls: 'text-emerald-600' },
  error: { icon: XCircle, cls: 'text-danger-600' },
  warning: { icon: AlertTriangle, cls: 'text-amber-600' },
  info: { icon: Info, cls: 'text-sky-600' },
};

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback((opts) => {
    const id = ++idRef.current;
    const t = { id, tone: 'info', duration: 4500, ...(typeof opts === 'string' ? { title: opts } : opts) };
    setToasts((list) => [...list.slice(-3), t]);
    if (t.duration > 0) window.setTimeout(() => dismiss(id), t.duration);
    return id;
  }, [dismiss]);

  const api = useRef(null);
  if (!api.current) {
    api.current = Object.assign((o) => toast(o), {});
  }
  api.current.success = (title, description) => toast({ title, description, tone: 'success' });
  api.current.error = (title, description) => toast({ title, description, tone: 'error', duration: 7000 });
  api.current.warning = (title, description) => toast({ title, description, tone: 'warning' });
  api.current.info = (title, description) => toast({ title, description, tone: 'info' });

  const confirm = useCallback(
    (opts) => new Promise((resolve) => setConfirmState({ confirmLabel: 'Confirm', cancelLabel: 'Cancel', tone: 'default', ...opts, resolve })),
    []
  );

  const closeConfirm = (result) => {
    confirmState?.resolve(result);
    setConfirmState(null);
  };

  return (
    <FeedbackContext.Provider value={{ toast: api.current, confirm }}>
      {children}

      {createPortal(
        <div className="fixed z-[1400] bottom-4 right-4 left-4 sm:left-auto sm:w-96 flex flex-col gap-2 pointer-events-none" aria-live="polite" aria-atomic="false">
          {toasts.map((t) => {
            const s = TOAST_STYLE[t.tone] || TOAST_STYLE.info;
            const Icon = s.icon;
            return (
              <div
                key={t.id}
                role={t.tone === 'error' ? 'alert' : 'status'}
                className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-lg animate-fade-up"
              >
                <Icon className={`w-[18px] h-[18px] mt-0.5 flex-shrink-0 ${s.cls}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-slate-900">{t.title}</p>
                  {t.description && <p className="text-xs text-slate-500 mt-0.5 break-words">{t.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="p-1 -mr-1 rounded text-slate-400 hover:text-slate-700"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>,
        document.body
      )}

      <Modal
        open={Boolean(confirmState)}
        onClose={() => closeConfirm(false)}
        size="sm"
        title={confirmState?.title}
        description={confirmState?.description}
        icon={confirmState?.tone === 'danger' ? AlertTriangle : undefined}
        iconTone={confirmState?.tone === 'danger' ? 'danger' : 'brand'}
        bodyClassName={confirmState?.body ? 'px-5 sm:px-6 py-4' : 'hidden'}
        footer={
          <>
            <Button variant="secondary" onClick={() => closeConfirm(false)}>{confirmState?.cancelLabel}</Button>
            <Button variant={confirmState?.tone === 'danger' ? 'danger' : 'primary'} onClick={() => closeConfirm(true)} data-autofocus>
              {confirmState?.confirmLabel}
            </Button>
          </>
        }
      >
        {confirmState?.body}
      </Modal>
    </FeedbackContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useToast must be used inside <FeedbackProvider>');
  return ctx.toast;
}

export function useConfirm() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useConfirm must be used inside <FeedbackProvider>');
  return ctx.confirm;
}
