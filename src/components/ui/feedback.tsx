/**
 * Toasts and confirmation dialogs.
 *
 * `useConfirm()` returns a promise-based confirm so destructive actions read
 * linearly at the call site:
 *
 *   if (!(await confirm({ title: 'Delete problem?', tone: 'danger' }))) return;
 *
 * Every irreversible action in the app goes through it.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { Button } from './primitives';
import { Icon, type IconName } from './Icon';
import { Modal } from './Modal';

/* --------------------------------- Toasts -------------------------------- */

type ToastTone = 'info' | 'success' | 'error' | 'warning';

interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
}

const TOAST_ICONS: Record<ToastTone, IconName> = {
  info: 'info',
  success: 'checkCircle',
  error: 'alert',
  warning: 'alert',
};

const TOAST_STYLES: Record<ToastTone, string> = {
  info: 'border-border-strong',
  success: 'border-positive/40',
  error: 'border-negative/40',
  warning: 'border-warning/40',
};

const TOAST_ICON_COLORS: Record<ToastTone, string> = {
  info: 'text-info',
  success: 'text-positive',
  error: 'text-negative',
  warning: 'text-warning',
};

interface ToastContextValue {
  toast: (message: string, options?: { tone?: ToastTone; detail?: string; action?: Toast['action']; durationMs?: number }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/* ------------------------------- Confirmation ---------------------------- */

export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  /** Require typing this exact word — reserved for truly unrecoverable actions. */
  requireTyping?: string;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [typed, setTyped] = useState('');
  const nextId = useRef(1);

  const toast = useCallback<ToastContextValue['toast']>((message, options = {}) => {
    const id = nextId.current++;
    const duration = options.durationMs ?? (options.tone === 'error' ? 7000 : 4000);
    setToasts((current) => [
      ...current.slice(-3),
      { id, message, tone: options.tone ?? 'info', detail: options.detail, action: options.action },
    ]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => {
    setTyped('');
    return new Promise<boolean>((resolve) => setPending({ ...options, resolve }));
  }, []);

  const settle = useCallback(
    (value: boolean) => {
      pending?.resolve(value);
      setPending(null);
      setTyped('');
    },
    [pending],
  );

  const toastValue = useMemo(() => ({ toast }), [toast]);
  const typingSatisfied = !pending?.requireTyping || typed.trim() === pending.requireTyping;

  return (
    <ToastContext.Provider value={toastValue}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        {typeof document !== 'undefined' &&
          createPortal(
            <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-3 pb-20 sm:items-end sm:px-5 sm:pb-5">
              {toasts.map((item) => (
                <div
                  key={item.id}
                  role="status"
                  className={clsx(
                    'animate-in pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border bg-bg-elevated px-3.5 py-3',
                    TOAST_STYLES[item.tone],
                  )}
                  style={{ boxShadow: '0 16px 40px -16px rgb(0 0 0 / 0.6)' }}
                >
                  <Icon
                    name={TOAST_ICONS[item.tone]}
                    size={17}
                    className={clsx('mt-0.5 shrink-0', TOAST_ICON_COLORS[item.tone])}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text">{item.message}</p>
                    {item.detail && <p className="mt-0.5 text-xs text-dim">{item.detail}</p>}
                  </div>
                  {item.action && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="-my-1 shrink-0"
                      onClick={() => {
                        item.action?.onClick();
                        setToasts((current) => current.filter((t) => t.id !== item.id));
                      }}
                    >
                      {item.action.label}
                    </Button>
                  )}
                  <button
                    type="button"
                    aria-label="დახურვა"
                    className="-my-1 -mr-1 shrink-0 rounded p-1 text-dim hover:text-text"
                    onClick={() => setToasts((current) => current.filter((t) => t.id !== item.id))}
                  >
                    <Icon name="x" size={14} />
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )}

        <Modal
          open={pending !== null}
          onClose={() => settle(false)}
          title={pending?.title ?? ''}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => settle(false)}>
                {pending?.cancelLabel ?? 'გაუქმება'}
              </Button>
              <Button
                variant={pending?.tone === 'danger' ? 'danger' : 'primary'}
                onClick={() => settle(true)}
                disabled={!typingSatisfied}
              >
                {pending?.confirmLabel ?? 'დადასტურება'}
              </Button>
            </>
          }
        >
          {pending?.message && <div className="text-sm leading-relaxed text-muted">{pending.message}</div>}
          {pending?.requireTyping && (
            <div className="mt-4">
              <label className="text-[13px] text-muted">
                Type <span className="font-mono font-semibold text-text">{pending.requireTyping}</span> to
                confirm
              </label>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="mt-1.5 h-10 w-full rounded-lg border border-border bg-surface-2 px-3 font-mono text-sm focus:border-accent focus:outline-none"
              />
            </div>
          )}
        </Modal>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue['toast'] {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <FeedbackProvider>');
  return context.toast;
}

export function useConfirm(): ConfirmFn {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used inside <FeedbackProvider>');
  return context;
}
