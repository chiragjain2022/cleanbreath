import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export type ToastVariant = 'success' | 'info' | 'warning';

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant, durationMs?: number) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
  dismissToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

const VARIANT_META: Record<
  ToastVariant,
  {
    Icon: typeof CheckCircle2;
    iconClass: string;
    barClass: string;
    ringClass: string;
  }
> = {
  success: {
    Icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-300 bg-emerald-500/15',
    barClass: 'from-emerald-400 to-sky-400',
    ringClass: 'border-emerald-400/35',
  },
  info: {
    Icon: Info,
    iconClass: 'text-sky-600 dark:text-sky-300 bg-sky-500/15',
    barClass: 'from-sky-400 to-violet-400',
    ringClass: 'border-sky-400/35',
  },
  warning: {
    Icon: AlertTriangle,
    iconClass: 'text-amber-600 dark:text-amber-300 bg-amber-500/15',
    barClass: 'from-amber-400 to-rose-400',
    ringClass: 'border-amber-400/35',
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const prefersReduced = useReducedMotion();

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'success', durationMs = 3200) => {
      const trimmed = message.trim();
      if (!trimmed) return;

      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => {
        // Deduplicate rapid identical toasts so we never spam the corner
        const filtered = prev.filter((t) => t.message !== trimmed);
        const next = [...filtered, { id, message: trimmed, variant, durationMs }];
        // Keep at most 3 toasts visible
        if (next.length > 3) {
          const removed = next.shift();
          if (removed) {
            const oldTimer = timersRef.current.get(removed.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              timersRef.current.delete(removed.id);
            }
          }
        }
        return next;
      });

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Top-right Glass Toast Viewport (positioned cleanly below sticky top bar) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        data-testid="toast-viewport"
        className="no-print pointer-events-none fixed top-[68px] lg:top-[76px] right-4 z-[60] flex flex-col items-end gap-2.5 w-[calc(100vw-2rem)] max-w-[330px]"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const meta = VARIANT_META[toast.variant];
            const Icon = meta.Icon;
            return (
              <motion.div
                key={toast.id}
                role="status"
                layout
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 28, scale: 0.94 }}
                animate={prefersReduced ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.94 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-auto cb-glass-strong relative w-full overflow-hidden rounded-2xl border ${meta.ringClass} px-3.5 py-3 flex items-center gap-3`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.iconClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="flex-1 min-w-0 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                  {toast.message}
                </p>
                <button
                  type="button"
                  data-no-ripple="true"
                  onClick={() => dismissToast(toast.id)}
                  aria-label={
                    typeof document !== 'undefined' && document.documentElement.lang === 'hi'
                      ? 'सूचना बंद करें'
                      : 'Dismiss notification'
                  }
                  className="-mr-1.5 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>

                {/* Auto-dismiss subtle gradient progress bar */}
                {!prefersReduced && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: toast.durationMs / 1000, ease: 'linear' }}
                    className={`pointer-events-none absolute bottom-0 left-0 right-0 h-[2.5px] origin-left bg-gradient-to-r ${meta.barClass}`}
                  />
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Lightweight global button click ripple layer.
 * Spawns a compositor-only radial wave inside an isolated `.cb-ripple-host`
 * without altering button overflow or clipping external badges/glows.
 */
export function ButtonRippleLayer() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const target = event.target as HTMLElement | null;
      if (!target) return;

      const button = target.closest('button:not(:disabled)') as HTMLButtonElement | null;
      if (!button || button.dataset.noRipple === 'true') return;

      const rect = button.getBoundingClientRect();
      if (rect.width < 12 || rect.height < 12) return;

      // Ensure positioning context only if currently static
      if (window.getComputedStyle(button).position === 'static') {
        button.style.position = 'relative';
      }

      let host = button.querySelector(':scope > .cb-ripple-host') as HTMLSpanElement | null;
      if (!host) {
        host = document.createElement('span');
        host.className = 'cb-ripple-host';
        host.setAttribute('aria-hidden', 'true');
        button.appendChild(host);
      }

      const size = Math.max(rect.width, rect.height) * 2.2;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      const wave = document.createElement('span');
      wave.className = 'cb-ripple-wave';
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${x}px`;
      wave.style.top = `${y}px`;

      host.appendChild(wave);

      let removed = false;
      const cleanup = () => {
        if (removed) return;
        removed = true;
        wave.remove();
        if (host && host.childElementCount === 0) {
          host.remove();
        }
      };

      wave.addEventListener('animationend', cleanup, { once: true });
      setTimeout(cleanup, 650);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return null;
}
