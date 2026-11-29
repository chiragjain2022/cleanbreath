import {
  CalendarClock,
  Check,
  HeartPulse,
  Home,
  Leaf,
  Repeat,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { memo, type MouseEvent,useEffect, useState } from 'react';

import { getCopy } from '@/i18n';
import type { ActionItem, Language } from '@/types';

interface ActionCardProps {
  item: ActionItem;
  category?: ActionItem['category'];
  completed: boolean;
  language: Language;
  onToggle: (id: string) => void;
  featured?: boolean;
  headingLevel?: 'h3' | 'h4';
}

const CATEGORY_THEMES = {
  routine: {
    iconGrad: 'from-sky-400 to-cyan-500 text-slate-950',
    hoverShadow: 'hover:shadow-[0_16px_38px_-16px_rgba(56,189,248,0.45)]',
    hoverBorder: 'hover:border-sky-400/45',
    checkActive: 'from-sky-400 to-emerald-400 text-slate-950',
    Icon: CalendarClock,
  },
  indoor: {
    iconGrad: 'from-emerald-400 to-teal-500 text-slate-950',
    hoverShadow: 'hover:shadow-[0_16px_38px_-16px_rgba(52,211,153,0.45)]',
    hoverBorder: 'hover:border-emerald-400/45',
    checkActive: 'from-emerald-400 to-teal-400 text-slate-950',
    Icon: Home,
  },
  swap: {
    iconGrad: 'from-amber-400 to-emerald-400 text-slate-950',
    hoverShadow: 'hover:shadow-[0_16px_38px_-16px_rgba(251,191,36,0.42)]',
    hoverBorder: 'hover:border-amber-400/45',
    checkActive: 'from-amber-400 to-emerald-400 text-slate-950',
    Icon: Repeat,
  },
  member: {
    iconGrad: 'from-violet-400 to-rose-400 text-slate-950',
    hoverShadow: 'hover:shadow-[0_16px_38px_-16px_rgba(167,139,250,0.45)]',
    hoverBorder: 'hover:border-violet-400/45',
    checkActive: 'from-violet-400 to-rose-400 text-slate-950',
    Icon: Users,
  },
} as const;

const CONFETTI_DOTS = [
  { x: -18, y: -16, color: '#34D399' },
  { x: 18, y: -18, color: '#38BDF8' },
  { x: -22, y: 8, color: '#FBBF24' },
  { x: 20, y: 10, color: '#A78BFA' },
  { x: 0, y: -24, color: '#FB7185' },
  { x: 12, y: 18, color: '#34D399' },
];

export const ActionCard = memo(function ActionCard({
  item,
  category,
  completed,
  language,
  onToggle,
  featured = false,
  headingLevel = 'h4',
}: ActionCardProps) {
  const copy = getCopy(language);
  const HeadingTag = headingLevel;
  const prefersReduced = useReducedMotion();
  const [burstKey, setBurstKey] = useState(0);
  const [isDesktopTilt, setIsDesktopTilt] = useState(false);

  // Desktop-only subtle 3D hover tilt (disabled on touch/mobile & reduced motion)
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 24, mass: 0.6 });

  useEffect(() => {
    if (typeof window === 'undefined' || prefersReduced) {
      setIsDesktopTilt(false);
      return;
    }
    const mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)');
    const sync = () => setIsDesktopTilt(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, [prefersReduced]);

  const handleCardMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (!isDesktopTilt || prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    // Clamp subtle 3D tilt to +-4.5 degrees
    rawRotateX.set((0.5 - py) * 9);
    rawRotateY.set((px - 0.5) * 9);
  };

  const handleCardMouseLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  const resolvedCategory = category ?? item.category ?? 'routine';
  const theme = CATEGORY_THEMES[resolvedCategory] ?? CATEGORY_THEMES.routine;
  const CategoryIcon = theme.Icon;

  const impactMeta =
    item.impactType === 'emissions'
      ? {
          icon: Leaf,
          pillStyle:
            'bg-gradient-to-r from-sky-500/20 to-cyan-400/20 border-sky-400/40 text-sky-900 dark:text-sky-200 shadow-[0_6px_20px_-8px_rgba(56,189,248,0.55)]',
        }
      : item.impactType === 'both'
        ? {
            icon: ShieldCheck,
            pillStyle:
              'bg-gradient-to-r from-emerald-500/20 via-teal-400/20 to-sky-500/20 border-emerald-400/45 text-emerald-950 dark:text-emerald-100 shadow-[0_6px_20px_-8px_rgba(52,211,153,0.5)]',
          }
        : {
            icon: HeartPulse,
            pillStyle:
              'bg-gradient-to-r from-emerald-500/20 to-teal-400/20 border-emerald-400/40 text-emerald-950 dark:text-emerald-200 shadow-[0_6px_20px_-8px_rgba(52,211,153,0.55)]',
          };

  const ImpactIcon = impactMeta.icon;

  const handleToggle = () => {
    if (!completed) {
      setBurstKey((k) => k + 1);
    }
    onToggle(item.id);
  };

  return (
    <motion.article
      data-action-card={item.id}
      onMouseMove={handleCardMouseMove}
      onMouseLeave={handleCardMouseLeave}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={isDesktopTilt ? { y: -3 } : undefined}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      style={
        isDesktopTilt && !prefersReduced
          ? {
              transformPerspective: 900,
              rotateX,
              rotateY,
              transformStyle: 'preserve-3d',
            }
          : undefined
      }
      className={`print-surface cb-card relative p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-shadow transition-colors ${theme.hoverShadow} ${theme.hoverBorder} ${
        completed
          ? 'ring-1 ring-emerald-400/50 bg-emerald-500/[0.06] dark:bg-emerald-400/[0.07]'
          : ''
      } ${featured ? 'sm:p-6' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.iconGrad} shadow-sm`}
          >
            <CategoryIcon className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <HeadingTag
              className={`font-display font-bold text-slate-900 dark:text-white leading-snug ${
                featured ? 'text-lg' : 'text-base'
              } ${completed ? 'line-through decoration-emerald-500/60 opacity-85' : ''}`}
            >
              {item.title}
            </HeadingTag>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {item.action}
            </p>
          </div>
        </div>

        {/* Mark Done Button with Confetti Check Burst */}
        <div className="relative shrink-0 no-print">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={handleToggle}
            aria-pressed={completed}
            aria-label={`${completed ? copy.dashboard.completed : copy.dashboard.markDone}: ${item.title}`}
            className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-2xl border inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all ${
              completed
                ? `bg-gradient-to-br ${theme.checkActive} border-transparent shadow-md`
                : 'cb-glass-subtle text-slate-600 dark:text-slate-300 hover:border-emerald-400/60 hover:text-emerald-700 dark:hover:text-emerald-300'
            }`}
          >
            <motion.span
              key={completed ? 'checked' : 'unchecked'}
              initial={{ scale: 0.6, rotate: -15 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 20 }}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            </motion.span>
            <span className="hidden sm:inline whitespace-nowrap">
              {completed ? copy.dashboard.completed : copy.dashboard.markDone}
            </span>
          </motion.button>

          {/* Mini Confetti Particles on Completion */}
          <AnimatePresence>
            {!prefersReduced && burstKey > 0 && completed && (
              <div
                key={burstKey}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
              >
                {CONFETTI_DOTS.map((dot) => (
                  <motion.span
                    key={`${dot.x}-${dot.y}-${dot.color}`}
                    initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    animate={{ opacity: 0, x: dot.x, y: dot.y, scale: 0.3 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: dot.color }}
                  />
                ))}
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* One-line "why" explanation */}
      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-0 sm:pl-[52px]">
        <span className="font-semibold text-slate-800 dark:text-slate-100">
          {copy.dashboard.whyLabel}:
        </span>{' '}
        {item.why}
      </p>

      {/* Glowing Gradient Impact Pill with One-Time Viewport Shimmer */}
      <div className="pt-3 border-t cb-divider flex flex-wrap items-center justify-between gap-2">
        <div
          data-impact-pill="true"
          className={`relative overflow-hidden inline-flex items-start sm:items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${impactMeta.pillStyle}`}
        >
          {!prefersReduced && (
            <motion.span
              aria-hidden="true"
              data-impact-shimmer="true"
              initial={{ x: '-140%' }}
              whileInView={{ x: '260%' }}
              viewport={{ once: true, amount: 0.45 }}
              transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1], delay: 0.14 }}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/65 dark:via-white/35 to-transparent"
            />
          )}
          <ImpactIcon className="relative z-10 h-3.5 w-3.5 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
          <span className="relative z-10 leading-snug">
            <span className="font-bold">{copy.dashboard.impactLabel}:</span> {item.impact}
          </span>
        </div>
      </div>
    </motion.article>
  );
});
