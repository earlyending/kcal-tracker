import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { TRAY } from './useFold';

type ToastInput = {
  text: string;
  /** It worked: a small check draws itself. Not for an error or «ничего не было». */
  done?: boolean;
  actionLabel?: string;
  onAction?: () => void;
  timeoutMs?: number;
};
type ToastState = ToastInput & { id: number; shownAt: number };

const ToastContext = createContext<(toast: ToastInput) => void>(() => undefined);

export const UNDO_TIMEOUT_MS = 5000;

/** Drawn from left to right, as by hand (.draw-check in src/index.css); the check of lucide runs the other way. */
function DrawnCheck() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="text-ok -mr-1 size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-testid="toast-check"
    >
      <path className="draw-check" pathLength={1} d="M4 12l5 5L20 6" />
    </svg>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState>();
  const counter = useRef(0);

  const show = useCallback((input: ToastInput) => {
    counter.current += 1;
    setToast({ ...input, id: counter.current, shownAt: performance.now() });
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
          className="floating animate-in fade-in-0 slide-in-from-bottom-2 fixed inset-x-4 z-50 mx-auto flex min-h-12 max-w-lg items-center gap-3 rounded-xl py-0.5 pr-1.5 pl-4"
          style={{ bottom: 'calc(var(--nav-space) + var(--foot-h, 0px) + 0.5rem)' }}
        >
          {/* the key: a second message in place of the first draws its own check */}
          {toast.done && <DrawnCheck key={toast.id} />}
          <span className="text-body flex-1 py-2">{toast.text}</span>
          {toast.actionLabel && (
            <button
              type="button"
              className="text-accent active:bg-edge text-body min-h-11 shrink-0 rounded-full px-3 font-medium transition-colors duration-150"
              onClick={() => {
                // the second half of a double press on the button that called this message
                if (performance.now() - toast.shownAt < TRAY.deafMs) return;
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
