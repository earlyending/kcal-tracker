import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type ToastInput = { text: string; actionLabel?: string; onAction?: () => void; timeoutMs?: number };
type ToastState = ToastInput & { id: number };

const ToastContext = createContext<(toast: ToastInput) => void>(() => undefined);

export const UNDO_TIMEOUT_MS = 5000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState>();
  const counter = useRef(0);

  const show = useCallback((input: ToastInput) => {
    counter.current += 1;
    setToast({ ...input, id: counter.current });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), toast.timeoutMs ?? UNDO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          role="status"
          className="bg-surface border-border animate-in fade-in-0 slide-in-from-bottom-2 fixed inset-x-3 z-50 flex items-center gap-3 rounded-xl border p-3 pl-4 shadow-xl shadow-black/40"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 4.5rem)' }}
        >
          <span className="flex-1 text-sm">{toast.text}</span>
          {toast.actionLabel && (
            <button
              type="button"
              className="bg-surface-2 text-text active:bg-surface-2/70 min-h-9 shrink-0 rounded-md px-3 text-sm font-medium"
              onClick={() => {
                toast.onAction?.();
                setToast(undefined);
              }}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastContext);
}
