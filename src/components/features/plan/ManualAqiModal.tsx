import { Gauge, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import { getCopy } from '@/i18n';
import type { Language } from '@/types';

interface ManualAqiModalProps {
  open: boolean;
  initialAqi?: number;
  language: Language;
  onClose: () => void;
  onSubmit: (aqi: number, pm25?: number) => void;
}

function ManualAqiDialogBody({
  initialAqi,
  language,
  onClose,
  onSubmit,
}: Omit<ManualAqiModalProps, 'open'>) {
  const copy = getCopy(language);
  const [aqiInput, setAqiInput] = useState<string>(
    initialAqi != null ? String(Math.round(initialAqi)) : ''
  );
  const [pm25Input, setPm25Input] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const aqiFieldRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Move focus into the dialog on mount and restore prior focus on unmount
  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusTimer = setTimeout(() => {
      aqiFieldRef.current?.focus();
    }, 30);

    return () => {
      clearTimeout(focusTimer);
      previousFocusRef.current?.focus?.();
    };
  }, []);

  // Trap Tab focus inside modal and close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;

      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), [href], select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAqi = Number(aqiInput);
    if (!aqiInput.trim() || !Number.isFinite(parsedAqi) || parsedAqi < 0 || parsedAqi > 999) {
      setError(
        language === 'hi'
          ? 'कृपया 0 से 999 के बीच मान्य AQI मान दर्ज करें।'
          : 'Please enter a valid AQI value between 0 and 999.'
      );
      return;
    }
    const parsedPm25 = pm25Input.trim() ? Number(pm25Input) : undefined;
    if (
      parsedPm25 !== undefined &&
      (!Number.isFinite(parsedPm25) || parsedPm25 < 0 || parsedPm25 > 1500)
    ) {
      setError(
        language === 'hi'
          ? 'कृपया 0 से 1500 के बीच मान्य PM2.5 मान दर्ज करें।'
          : 'Please enter a valid PM2.5 number between 0 and 1500.'
      );
      return;
    }
    setError(null);
    onSubmit(parsedAqi, parsedPm25);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-aqi-title"
      aria-describedby="manual-aqi-desc"
    >
      <motion.div
        ref={dialogRef}
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="cb-card-hero w-full max-w-md p-5 sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-sm">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="manual-aqi-title"
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
              >
                {copy.dashboard.manualModalTitle}
              </h2>
              <p
                id="manual-aqi-desc"
                className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
              >
                {copy.dashboard.manualModalDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.dashboard.cancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="manual-aqi-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              US AQI (0–999) *
            </label>
            <input
              ref={aqiFieldRef}
              id="manual-aqi-input"
              type="number"
              min={0}
              max={999}
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'manual-aqi-error' : undefined}
              value={aqiInput}
              onChange={(e) => setAqiInput(e.target.value)}
              placeholder={language === 'hi' ? 'उदा. 345' : 'e.g. 345'}
              className="w-full min-h-[46px] px-4 cb-radius-sm bg-white/80 dark:bg-white/5 border cb-divider text-sm font-mono-tabular font-semibold text-slate-900 dark:text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="manual-pm25-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              PM2.5 µg/m³ ({language === 'hi' ? 'वैकल्पिक' : 'optional'})
            </label>
            <input
              id="manual-pm25-input"
              type="number"
              min={0}
              max={1500}
              step="0.1"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'manual-aqi-error' : undefined}
              value={pm25Input}
              onChange={(e) => setPm25Input(e.target.value)}
              placeholder={language === 'hi' ? 'उदा. 210' : 'e.g. 210'}
              className="w-full min-h-[46px] px-4 cb-radius-sm bg-white/80 dark:bg-white/5 border cb-divider text-sm font-mono-tabular font-semibold text-slate-900 dark:text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
            />
          </div>

          {error && (
            <p
              id="manual-aqi-error"
              className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 cb-radius-sm px-3.5 py-2.5"
              role="alert"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cb-glass min-h-[44px] px-4 cb-radius-sm text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/10 whitespace-nowrap"
            >
              {copy.dashboard.cancel}
            </button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="submit"
              className="min-h-[44px] px-5 cb-radius-sm bg-gradient-to-r from-emerald-500 to-sky-500 hover:brightness-110 text-white text-sm font-bold shadow-[0_8px_22px_-6px_rgba(52,211,153,0.5)] whitespace-nowrap"
            >
              {copy.dashboard.applyManual}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

export function ManualAqiModal({
  open,
  initialAqi,
  language,
  onClose,
  onSubmit,
}: ManualAqiModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <ManualAqiDialogBody
          key={initialAqi ?? 'blank'}
          initialAqi={initialAqi}
          language={language}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </AnimatePresence>
  );
}
