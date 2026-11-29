import { ArrowRight, Check, Flame, Leaf, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

import { ActionCard } from '@/components/features/plan';
import { CompareDayChart } from '@/components/features/plan';
import { DoneTodayRow } from '@/components/features/plan';
import { AnimatedNumber } from '@/components/ui';
import { EmptyStateIllustration } from '@/components/ui';
import { getCopy } from '@/i18n';
import type { ActionItem, Language, TrackerState } from '@/types';
import {
  calculateStreak,
  getLast7Days,
  getTodayDateKey,
  type TrackerStats,
} from '@/utils/airQuality';

interface ImpactTrackerProps {
  actions: ActionItem[];
  trackerState: TrackerState;
  stats: TrackerStats;
  language: Language;
  onToggleAction: (id: string) => void;
  onGoToPlan: () => void;
}

export function ImpactTracker({
  actions,
  trackerState,
  stats,
  language,
  onToggleAction,
  onGoToPlan,
}: ImpactTrackerProps) {
  const copy = getCopy(language);
  const [filter, setFilter] = useState<'all' | 'remaining' | 'done'>('all');

  const todayKey = getTodayDateKey();
  const completedToday = trackerState.history[todayKey] ?? [];
  const completedSet = new Set(completedToday);
  const streak = calculateStreak(trackerState.history, todayKey);
  const last7Days = getLast7Days(todayKey, trackerState.history, language);

  const filteredActions = actions.filter((item) => {
    if (filter === 'done') return completedSet.has(item.id);
    if (filter === 'remaining') return !completedSet.has(item.id);
    return true;
  });

  const actionById = new Map(actions.map((a) => [a.id, a]));
  const completedActions = completedToday
    .map((id) => actionById.get(id))
    .filter((item): item is ActionItem => Boolean(item));

  if (actions.length === 0) {
    return (
      <div className="cb-card-hero p-8 sm:p-12 text-center flex flex-col items-center space-y-4">
        <EmptyStateIllustration kind="tracker-empty" className="w-36 h-28" />
        <div className="space-y-1.5 max-w-md">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {copy.tracker.emptyTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.tracker.emptyDesc}
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onGoToPlan}
          className="min-h-[46px] px-6 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2 shadow-sm whitespace-nowrap"
        >
          <span>{copy.tracker.goToPlan}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </motion.button>
      </div>
    );
  }

  // Circular Progress Ring Geometry
  const completionPct =
    stats.totalCount > 0 ? Math.round((stats.completedCount / stats.totalCount) * 100) : 0;
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - completionPct / 100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {copy.tracker.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {copy.tracker.subtitle}
        </p>
      </div>

      {/* Bento KPI Row: Circular Progress Ring + Running Savings + Streak Flame & 7-Day Mini Calendar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Circular Progress Ring Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="md:col-span-5 cb-card p-5 sm:p-6 flex items-center gap-5"
        >
          <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" aria-hidden="true">
              <defs>
                <linearGradient id="cbTrackerRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
              </defs>
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                className="text-slate-900/10 dark:text-white/10"
                strokeWidth="10"
              />
              <motion.circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="url(#cbTrackerRingGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                initial={{ strokeDashoffset: ringCircumference }}
                animate={{ strokeDashoffset: ringOffset }}
                transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <AnimatedNumber
                value={completionPct}
                suffix="%"
                className="font-number text-2xl font-bold text-slate-900 dark:text-white leading-none"
              />
              <span className="mt-1 text-[10px] font-semibold font-mono-tabular text-slate-500 dark:text-slate-400">
                {stats.completedCount}/{stats.totalCount}
              </span>
            </div>
          </div>

          <div className="space-y-2 min-w-0">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {language === 'hi' ? 'आज की प्रगति' : "Today's Completion"}
            </p>
            <p className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
              {stats.completedCount} {language === 'hi' ? 'में से' : 'of'} {stats.totalCount}{' '}
              {language === 'hi' ? 'पूर्ण' : 'actions done'}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ~{stats.exposureReducedPct}% {language === 'hi' ? 'बचाव' : 'exposure cut'}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <Leaf className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                {stats.co2AvoidedKg.toFixed(1)} kg CO₂
              </span>
            </div>
          </div>
        </motion.div>

        {/* Running Exposure & CO2 Impact Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="md:col-span-3 cb-card p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{copy.tracker.exposureReduced}</span>
            <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          </div>
          <div>
            <AnimatedNumber
              value={stats.exposureReducedPct}
              prefix="~"
              suffix="%"
              className="font-number text-4xl font-bold text-slate-900 dark:text-white leading-none"
            />
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
              {stats.co2AvoidedKg.toFixed(1)} / {stats.potentialCo2AvoidedKg.toFixed(1)} kg CO₂
            </p>
          </div>
        </motion.div>

        {/* Streak Flame Counter + 7-Day Mini Calendar with Filled Dots */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="md:col-span-4 cb-card p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {copy.tracker.weeklyStreak}
              </span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <AnimatedNumber
                  value={streak}
                  className="font-number text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white leading-none"
                />
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  {copy.tracker.days}
                </span>
              </div>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-slate-950 shadow-[0_10px_28px_-10px_rgba(251,191,36,0.7)]">
              <Flame className="h-6 w-6" aria-hidden="true" />
            </div>
          </div>

          {/* 7-Day Mini Calendar with Filled Dots */}
          <div
            className="grid grid-cols-7 gap-1.5 pt-2 border-t cb-divider"
            aria-label={copy.tracker.last7Days}
          >
            {last7Days.map((day) => {
              const active = day.count > 0;
              return (
                <div
                  key={day.dateKey}
                  title={`${day.dateKey}: ${day.count} ${language === 'hi' ? 'कार्य' : 'actions'}`}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`text-[10px] font-semibold ${
                      day.isToday
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {language === 'hi' ? day.dayShort : day.dayShort.slice(0, 1)}
                  </span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full transition-all ${
                      active
                        ? 'bg-gradient-to-br from-emerald-400 to-sky-400 text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.55)]'
                        : day.isToday
                          ? 'bg-slate-900/8 dark:bg-white/10 ring-2 ring-emerald-400/70'
                          : 'bg-slate-900/6 dark:bg-white/8'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5 stroke-[2.6]" aria-hidden="true" />}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* Compare My Day Bar Chart */}
      <CompareDayChart stats={stats} language={language} />

      {/* Completed Actions Slide-In Row */}
      <DoneTodayRow
        completedActions={completedActions}
        totalActionsCount={actions.length}
        language={language}
        onToggleAction={onToggleAction}
      />

      {/* Action Checklist */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {language === 'hi' ? 'आज की चेकलिस्ट' : "Today's Checklist"}
          </h2>

          <div
            role="tablist"
            aria-label={copy.a11y.filterTracker}
            className="cb-glass-subtle inline-flex rounded-2xl p-1"
          >
            {(
              [
                ['all', copy.tracker.filterAll],
                ['remaining', copy.tracker.filterRemaining],
                ['done', copy.tracker.filterDone],
              ] as const
            ).map(([key, label]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(key)}
                  className={`relative min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="tracker-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredActions.length === 0 ? (
          <div className="cb-card p-8 sm:p-10 flex flex-col items-center justify-center text-center space-y-3.5">
            <EmptyStateIllustration
              kind={filter === 'done' ? 'tracker-done-empty' : 'tracker-all-done'}
              className="w-32 h-24"
            />
            <div className="space-y-1 max-w-md">
              <p className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                {filter === 'done'
                  ? language === 'hi'
                    ? 'अभी तक कोई कार्य पूरा नहीं हुआ'
                    : 'No completed habits yet today'
                  : language === 'hi'
                    ? 'आज के सभी उपाय पूरे!'
                    : 'Every habit ticked off for today'}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {filter === 'done'
                  ? language === 'hi'
                    ? 'शुरुआत करने के लिए एक आसान उपाय चुनें — हर टिक आपकी अनुमानित सुरक्षा बढ़ाता है।'
                    : 'Tick your first clean-air action to start reducing today’s estimated PM2.5 exposure.'
                  : language === 'hi'
                    ? 'शानदार काम! आपने आज अपने परिवार की सुरक्षा के सभी कदम पूरे कर लिए हैं।'
                    : 'Great work — your household has completed every recommended protection step today.'}
              </p>
            </div>
            {filter === 'done' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setFilter('remaining')}
                className="min-h-[44px] px-4 rounded-2xl cb-glass-subtle hover:border-emerald-400/55 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
              >
                {language === 'hi' ? 'बाकी उपाय देखें' : 'Show remaining actions'}
              </motion.button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredActions.map((item) => (
              <ActionCard
                key={item.id}
                item={item}
                headingLevel="h3"
                completed={completedSet.has(item.id)}
                language={language}
                onToggle={onToggleAction}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
