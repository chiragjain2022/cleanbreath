import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { ActionItem, Language } from '../types';

interface DoneTodayRowProps {
  completedActions: ActionItem[];
  totalActionsCount: number;
  language: Language;
  onToggleAction: (id: string) => void;
}

export function DoneTodayRow({
  completedActions,
  totalActionsCount,
  language,
  onToggleAction,
}: DoneTodayRowProps) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {completedActions.length > 0 && (
        <motion.section
          key="done-today-row"
          data-testid="done-today-row"
          aria-label={language === 'hi' ? 'आज पूरे किए गए कार्य' : 'Done today'}
          layout
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="no-print cb-card border-emerald-400/35 bg-emerald-500/[0.06] dark:bg-emerald-400/[0.07] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-[0_6px_18px_-6px_rgba(52,211,153,0.65)]">
                <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                  {language === 'hi' ? 'आज पूरे किए गए' : 'Done today'}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300">
                  {language === 'hi'
                    ? `${completedActions.length}/${totalActionsCount} कार्य पूरे · हटाने के लिए टैप करें`
                    : `${completedActions.length} of ${totalActionsCount} completed · tap any item to undo`}
                </p>
              </div>
            </div>

            <span className="font-mono-tabular text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 border border-emerald-400/35 rounded-full px-3 py-1">
              {completedActions.length} {language === 'hi' ? 'पूर्ण' : 'done'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <AnimatePresence initial={false}>
              {completedActions.map((item) => (
                <motion.button
                  key={item.id}
                  type="button"
                  layout
                  initial={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, x: -18, scale: 0.86 }
                  }
                  animate={
                    prefersReduced
                      ? { opacity: 1 }
                      : { opacity: 1, x: 0, scale: 1 }
                  }
                  exit={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.85, x: 10 }
                  }
                  transition={{
                    type: 'spring',
                    stiffness: 380,
                    damping: 26,
                  }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onToggleAction(item.id)}
                  aria-label={`${language === 'hi' ? 'अपूर्ण चिह्नित करें' : 'Undo completed action'}: ${item.title}`}
                  className="group min-h-[44px] max-w-full rounded-2xl bg-white/80 dark:bg-emerald-950/55 border border-emerald-400/40 hover:border-emerald-400/75 px-3 py-2 inline-flex items-center gap-2 text-left text-xs font-semibold text-slate-800 dark:text-emerald-100 shadow-xs transition-colors"
                >
                  {/* Animated Checkmark Path Draw */}
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-xs">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    >
                      <motion.path
                        d="M3.2 8.4L6.5 11.6L12.8 4.8"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: prefersReduced ? 1 : 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1], delay: 0.06 }}
                      />
                    </svg>
                  </span>
                  <span className="truncate max-w-[210px] sm:max-w-[260px]">{item.title}</span>
                  <RotateCcw
                    className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-75 transition-opacity text-slate-500 dark:text-emerald-300"
                    aria-hidden="true"
                  />
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
