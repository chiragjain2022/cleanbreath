import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Baby,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  HeartPulse,
  Home,
  Info,
  Leaf,
  PawPrint,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AirQualityData, CleanBreathPlan, Language, UserProfile } from '../types';
import {
  extractAllActions,
  formatPlanAsText,
  getAqiSeverity,
  localizeRiskLevel,
  type TrackerStats,
} from '../utils/airQuality';
import { isSafeHttpUrl } from '../utils/grounding';
import { downloadPlanAsPng } from '../utils/exportImage';
import { getCopy } from '../utils/i18n';
import { AqiGauge } from './AqiGauge';
import { ForecastChart } from './ForecastChart';
import { CompareDayChart } from './CompareDayChart';
import { ActionCard } from './ActionCard';
import { DoneTodayRow } from './DoneTodayRow';
import { useToast } from './ToastSystem';
import { PlanGeneratingState } from './VisualPrimitives';
import { EmptyStateIllustration } from './EmptyStateIllustration';

interface PlanDashboardProps {
  profile: UserProfile;
  airQuality: AirQualityData | null;
  aqiLoading: boolean;
  aqiError: string | null;
  plan: CleanBreathPlan | null;
  planLoading: boolean;
  planError: string | null;
  language: Language;
  completedIds: string[];
  trackerStats: TrackerStats;
  onToggleAction: (id: string) => void;
  onRefreshAqi: () => void;
  onRetryPlan: () => void;
  onOpenManualAqi: () => void;
}

function getMemberAvatarMeta(groupName: string) {
  const lower = groupName.toLowerCase();
  if (lower.includes('infant') || lower.includes('toddler') || lower.includes('child') || lower.includes('बच्च') || lower.includes('शिशु')) {
    return {
      Icon: Baby,
      grad: 'from-sky-400 to-violet-400 text-slate-950',
      ring: 'ring-sky-400/35',
    };
  }
  if (lower.includes('elder') || lower.includes('senior') || lower.includes('बुजुर्ग')) {
    return {
      Icon: UserCheck,
      grad: 'from-amber-400 to-rose-400 text-slate-950',
      ring: 'ring-amber-400/35',
    };
  }
  if (lower.includes('asthma') || lower.includes('heart') || lower.includes('lung') || lower.includes('resp') || lower.includes('अस्थमा') || lower.includes('श्वसन')) {
    return {
      Icon: HeartPulse,
      grad: 'from-rose-400 to-violet-500 text-white',
      ring: 'ring-rose-400/35',
    };
  }
  if (lower.includes('pregnan') || lower.includes('गर्भवती')) {
    return {
      Icon: Sparkles,
      grad: 'from-violet-400 to-fuchsia-400 text-slate-950',
      ring: 'ring-violet-400/35',
    };
  }
  if (lower.includes('pet') || lower.includes('पालतू')) {
    return {
      Icon: PawPrint,
      grad: 'from-emerald-400 to-sky-400 text-slate-950',
      ring: 'ring-emerald-400/35',
    };
  }
  return {
    Icon: Users,
    grad: 'from-violet-400 to-sky-400 text-slate-950',
    ring: 'ring-violet-400/35',
  };
}

export function PlanDashboard({
  profile,
  airQuality,
  aqiLoading,
  aqiError,
  plan,
  planLoading,
  planError,
  language,
  completedIds,
  trackerStats,
  onToggleAction,
  onRefreshAqi,
  onRetryPlan,
  onOpenManualAqi,
}: PlanDashboardProps) {
  const copy = getCopy(language);
  const { showToast } = useToast();
  const [routineSlot, setRoutineSlot] = useState<'all' | 'morning' | 'midday' | 'evening'>('all');
  const [indoorTier, setIndoorTier] = useState<'free' | 'under500' | 'purifierOwners'>(
    profile.lifestyle.hasPurifier ? 'purifierOwners' : 'free'
  );
  const [copied, setCopied] = useState(false);

  const handleCopyPlan = async () => {
    if (!plan || !airQuality) return;
    const text = formatPlanAsText(plan, profile, airQuality, language);
    let didCopy: boolean;
    try {
      await navigator.clipboard.writeText(text);
      didCopy = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        didCopy = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        didCopy = false;
      }
    }
    if (didCopy) {
      setCopied(true);
      showToast(
        language === 'hi' ? 'क्लिपबोर्ड पर कॉपी हो गया' : 'Copied to clipboard',
        'success'
      );
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleDownloadPng = () => {
    if (!plan || !airQuality) return;
    downloadPlanAsPng(plan, profile, airQuality, language);
    showToast(
      language === 'hi' ? 'योजना छवि सहेजी गई' : 'Saved plan image',
      'info'
    );
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const severity = airQuality ? getAqiSeverity(airQuality.usAqi) : null;
  const completedSet = new Set(completedIds);

  const allPlanActions = useMemo(() => extractAllActions(plan), [plan]);
  const completedActions = useMemo(() => {
    const byId = new Map(allPlanActions.map((a) => [a.id, a]));
    return completedIds
      .map((id) => byId.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [allPlanActions, completedIds]);

  const timelineGroups = plan
    ? (
        [
          {
            key: 'morning' as const,
            label: copy.dashboard.morning,
            timeTag: '06:00 – 11:00',
            Icon: Sunrise,
            dotClass: 'from-amber-400 to-orange-400',
            items: plan.dailyRoutine.morning ?? [],
          },
          {
            key: 'midday' as const,
            label: copy.dashboard.midday,
            timeTag: '11:00 – 16:00',
            Icon: Sun,
            dotClass: 'from-emerald-400 to-sky-400',
            items: plan.dailyRoutine.midday ?? [],
          },
          {
            key: 'evening' as const,
            label: copy.dashboard.evening,
            timeTag: '17:00 – 22:00',
            Icon: Sunset,
            dotClass: 'from-violet-400 to-rose-400',
            items: plan.dailyRoutine.evening ?? [],
          },
        ] as const
      ).filter((g) => routineSlot === 'all' || g.key === routineSlot)
    : [];

  return (
    <div className="space-y-6">
      {/* AQI Fetch Error Fallback Banner (also shown when a refresh fails over stale data) */}
      {aqiError && (
        <div
          role="alert"
          className="cb-card border-amber-400/45 bg-amber-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertCircle
              className="h-5 w-5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {language === 'hi'
                  ? 'लाइव Open-Meteo डेटा लोड नहीं हो सका'
                  : 'Live Open-Meteo AQI could not be reached'}
              </h2>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{aqiError}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onRefreshAqi}
              className="min-h-[44px] px-4 rounded-2xl cb-glass-subtle text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              {copy.controls.retry}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onOpenManualAqi}
              className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 text-xs font-bold whitespace-nowrap shadow-sm"
            >
              {copy.controls.manualAqi}
            </motion.button>
          </div>
        </div>
      )}

      {/* 1. HERO AQI CARD (Gauge + Needle + Mini Stat Tiles with Sparklines) */}
      {aqiLoading && !airQuality ? (
        <div
          aria-busy="true"
          aria-label={copy.dashboard.loadingAqi}
          className="cb-card-hero p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="cb-shimmer h-10 w-10 rounded-2xl" />
              <div className="space-y-2">
                <div className="cb-shimmer h-5 w-40 rounded-lg" />
                <div className="cb-shimmer h-3.5 w-28 rounded-lg" />
              </div>
            </div>
            <div className="cb-shimmer h-9 w-24 rounded-2xl" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 flex flex-col items-center gap-4">
              <div className="cb-shimmer h-40 w-64 rounded-3xl" />
              <div className="cb-shimmer h-8 w-56 rounded-full" />
            </div>
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="cb-shimmer h-28 rounded-2xl" />
              ))}
            </div>
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 text-center">
            {copy.dashboard.loadingAqi}
          </p>
        </div>
      ) : airQuality ? (
        <AqiGauge
          airQuality={airQuality}
          locationName={profile.location.name}
          language={language}
          verdictLine={
            plan && severity && plan.todaySummary.riskLevel === severity.level
              ? plan.todaySummary.headline
              : undefined
          }
          isRefreshing={aqiLoading}
          onRefresh={onRefreshAqi}
          onOpenManual={onOpenManualAqi}
        />
      ) : (
        <div className="cb-card-hero p-8 sm:p-10 flex flex-col items-center justify-center text-center min-h-[280px] gap-4">
          <EmptyStateIllustration kind="manual-aqi" className="w-36 h-28" />
          <div className="space-y-1.5 max-w-md">
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {language === 'hi'
                ? 'अपनी हवा की रीडिंग जोड़ें'
                : 'Add a local AQI reading to begin'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {language === 'hi'
                ? 'शुरू करने के लिए वर्तमान AQI दर्ज करें ताकि हम आपके परिवार की योजना बना सकें।'
                : 'Enter your neighbourhood AQI reading manually and we will build your personalised clean-air plan.'}
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenManualAqi}
            className="min-h-[44px] px-6 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 text-sm font-bold shadow-md whitespace-nowrap"
          >
            {copy.controls.manualAqi}
          </motion.button>
        </div>
      )}

      {/* 2. HORIZONTAL 24-HOUR FORECAST STRIP */}
      {aqiLoading && !airQuality ? (
        <div className="cb-card p-5 sm:p-6 space-y-4">
          <div className="cb-shimmer h-5 w-48 rounded-lg" />
          <div className="flex gap-2.5 overflow-hidden">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="cb-shimmer h-28 w-20 shrink-0 rounded-2xl" />
            ))}
          </div>
        </div>
      ) : airQuality ? (
        <ForecastChart hourly={airQuality.hourly} language={language} />
      ) : null}

      {/* 3. TODAY'S VERDICT + COMPARE MY DAY SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          {planLoading ? (
            <PlanGeneratingState language={language} locationName={profile.location.name} />
          ) : planError ? (
            <div
              role="alert"
              className="cb-card border-rose-400/45 p-6 h-full flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-rose-600 dark:text-rose-300 font-semibold text-sm">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {language === 'hi'
                      ? 'योजना तैयार करने में समस्या'
                      : 'Could not generate your plan'}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {planError}
                </p>
              </div>
              <div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={onRetryPlan}
                  className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2 shadow-sm"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.controls.retry}</span>
                </motion.button>
              </div>
            </div>
          ) : plan ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="print-surface cb-card p-5 sm:p-6 h-full flex flex-col justify-between gap-5"
            >
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-semibold ${severity?.textClass ?? 'text-emerald-600 dark:text-emerald-300'}`}
                    >
                      {localizeRiskLevel(plan.todaySummary.riskLevel, language)} ·{' '}
                      {language === 'hi' ? 'आज का निष्कर्ष' : "Today's Brief"}
                    </span>
                    <span className="inline-flex items-center rounded-full border cb-divider cb-glass-subtle px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {copy.dashboard.builtForBadge}
                    </span>
                  </div>
                  {plan.language !== language && (
                    <button
                      type="button"
                      onClick={onRetryPlan}
                      className="no-print min-h-[36px] text-xs font-semibold text-emerald-700 dark:text-emerald-300 underline underline-offset-2"
                    >
                      {copy.controls.regenerateInLang}
                    </button>
                  )}
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  {plan.todaySummary.headline}
                </h2>

                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                  {plan.todaySummary.verdict}
                </p>

                <div className="cb-card-sub px-4 py-3 text-sm text-slate-900 dark:text-slate-100 font-medium">
                  {plan.todaySummary.keyTakeaway}
                </div>
              </div>

              {/* Share & Export Actions */}
              <div className="no-print pt-3 border-t cb-divider flex flex-wrap items-center gap-2.5">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleCopyPlan}
                  className="min-h-[44px] px-4 py-2 rounded-2xl bg-slate-900 text-white dark:bg-gradient-to-r dark:from-emerald-400 dark:to-sky-400 dark:text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shadow-sm"
                >
                  {copied ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{copied ? copy.controls.copied : copy.controls.copyPlan}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleDownloadPng}
                  className="min-h-[44px] px-4 py-2 rounded-2xl cb-glass-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.controls.saveImage}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handlePrintPdf}
                  className="min-h-[44px] px-4 py-2 rounded-2xl cb-glass-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.controls.printPdf}</span>
                </motion.button>
              </div>
            </motion.div>
          ) : null}
        </div>

        <div className="lg:col-span-5">
          {aqiLoading && !airQuality ? (
            <div className="cb-card p-6 h-full space-y-4">
              <div className="cb-shimmer h-5 w-40 rounded-lg" />
              <div className="cb-shimmer h-36 w-full rounded-2xl" />
            </div>
          ) : (
            <CompareDayChart stats={trackerStats} language={language} />
          )}
        </div>
      </div>

      {/* Shimmer Skeleton Grid while Plan is Generating */}
      {planLoading && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 cb-card p-5 space-y-3">
            <div className="cb-shimmer h-5 w-2/3 rounded-lg" />
            <div className="cb-shimmer h-4 w-full rounded-lg" />
            <div className="cb-shimmer h-4 w-4/5 rounded-lg" />
            <div className="cb-shimmer h-8 w-44 rounded-full" />
          </div>
          <div className="md:col-span-5 cb-card p-5 space-y-3">
            <div className="cb-shimmer h-5 w-1/2 rounded-lg" />
            <div className="cb-shimmer h-4 w-full rounded-lg" />
            <div className="cb-shimmer h-4 w-3/4 rounded-lg" />
            <div className="cb-shimmer h-8 w-36 rounded-full" />
          </div>
        </div>
      )}

      {/* 4. FULL STRUCTURED BENTO & TIMELINE PLAN SECTIONS */}
      {plan && !planLoading && (
        <div className="space-y-10">
          {/* Completed Actions Slide-In Row */}
          <DoneTodayRow
            completedActions={completedActions}
            totalActionsCount={allPlanActions.length}
            language={language}
            onToggleAction={onToggleAction}
          />

          {/* SECTION A: DAILY ROUTINE — GLOWING VERTICAL TIMELINE */}
          <section aria-labelledby="section-routine" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-cyan-500 text-slate-950 shadow-[0_10px_28px_-10px_rgba(56,189,248,0.65)]">
                  <CalendarClock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="section-routine"
                    className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
                  >
                    {copy.dashboard.routineTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    {language === 'hi'
                      ? 'सुबह से शाम तक आपके दिन की सुरक्षित समय-सारणी'
                      : 'Time-blocked smog protection across your day'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {copy.dashboard.bestWindow}: {plan.dailyRoutine.bestHours}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300 font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {copy.dashboard.worstWindow}: {plan.dailyRoutine.worstHours}
                    </span>
                  </div>
                </div>
              </div>

              {/* Segmented Time-of-Day Filter with Shared-Layout Pill */}
              <div
                role="tablist"
                aria-label={copy.dashboard.routineTitle}
                className="no-print cb-glass-subtle cb-no-scrollbar inline-flex max-w-full overflow-x-auto rounded-2xl p-1 self-start"
              >
                {(
                  [
                    ['all', language === 'hi' ? 'पूरा दिन' : 'Full Day', Clock],
                    ['morning', copy.dashboard.morning, Sunrise],
                    ['midday', copy.dashboard.midday, Sun],
                    ['evening', copy.dashboard.evening, Sunset],
                  ] as const
                ).map(([slot, label, Icon]) => {
                  const active = routineSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setRoutineSlot(slot)}
                      className={`relative min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        active
                          ? 'text-slate-950 dark:text-slate-950'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="routine-slot-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 shadow-sm"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Glowing Vertical Timeline */}
            <div className="relative pl-6 sm:pl-9 space-y-6">
              {/* Glowing vertical gradient line */}
              <div
                aria-hidden="true"
                className="absolute left-2.5 sm:left-3.5 top-3 bottom-3 w-[2px] rounded-full bg-gradient-to-b from-amber-400 via-sky-400 to-violet-500 shadow-[0_0_14px_rgba(56,189,248,0.6)]"
              />

              {timelineGroups.map((group) => {
                const SlotIcon = group.Icon;
                return (
                  <div key={group.key} className="relative space-y-3">
                    {/* Glowing Timeline Node */}
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`absolute -left-6 sm:-left-9 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-gradient-to-br ${group.dotClass} text-slate-950 ring-4 ring-[var(--cb-bg)] shadow-md`}
                      >
                        <SlotIcon className="h-3.5 w-3.5" />
                      </span>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {group.label}
                      </h3>
                      <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                        {group.timeTag}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {group.items.map((item) => (
                        <ActionCard
                          key={item.id}
                          item={item}
                          category="routine"
                          completed={completedSet.has(item.id)}
                          language={language}
                          onToggle={onToggleAction}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION B: INDOOR AIR HACKS — BENTO GRID */}
          <section aria-labelledby="section-indoor" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-[0_10px_28px_-10px_rgba(52,211,153,0.65)]">
                  <Home className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="section-indoor"
                    className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
                  >
                    {copy.dashboard.indoorTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    {language === 'hi'
                      ? 'हर बजट के लिए व्यावहारिक इनडोर वायु सुधार'
                      : 'Budget-tiered ways to keep indoor air noticeably cleaner'}
                  </p>
                </div>
              </div>

              <div
                role="tablist"
                aria-label={copy.dashboard.indoorTitle}
                className="no-print cb-glass-subtle cb-no-scrollbar inline-flex max-w-full overflow-x-auto rounded-2xl p-1 self-start"
              >
                {(
                  [
                    ['free', copy.dashboard.tierFree],
                    ['under500', copy.dashboard.tierUnder500],
                    ['purifierOwners', copy.dashboard.tierPurifier],
                  ] as const
                ).map(([tier, label]) => {
                  const active = indoorTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setIndoorTier(tier)}
                      className={`relative min-h-[40px] px-2.5 sm:px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'text-slate-950'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="indoor-tier-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 shadow-sm"
                        />
                      )}
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bento Grid: lead card gets prominent span on desktop when odd count */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {(plan.indoorHacks[indoorTier] ?? []).map((item, idx, arr) => {
                const spanClass =
                  arr.length === 3 && idx === 0
                    ? 'md:col-span-12 lg:col-span-7'
                    : arr.length === 3 && idx === 1
                      ? 'md:col-span-6 lg:col-span-5'
                      : arr.length === 3 && idx === 2
                        ? 'md:col-span-6 lg:col-span-12'
                        : 'md:col-span-6';
                return (
                  <div key={item.id} className={spanClass}>
                    <ActionCard
                      item={item}
                      category="indoor"
                      headingLevel="h3"
                      featured={idx === 0}
                      completed={completedSet.has(item.id)}
                      language={language}
                      onToggle={onToggleAction}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION C: SUSTAINABLE SWAPS — ASYMMETRIC BENTO GRID */}
          <section aria-labelledby="section-swaps" className="space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-emerald-400 text-slate-950 shadow-[0_10px_28px_-10px_rgba(251,191,36,0.55)]">
                <Leaf className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="section-swaps"
                  className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
                >
                  {copy.dashboard.swapsTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  {language === 'hi'
                    ? 'आपके यातायात, रसोई और हीटिंग के अनुसार कम-उत्सर्जन विकल्प'
                    : 'Lower-emission swaps tailored to your commute, kitchen, and winter heating'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {(plan.sustainableSwaps ?? []).map((item, idx) => {
                const spanClass =
                  idx % 3 === 0
                    ? 'md:col-span-12 lg:col-span-7'
                    : idx % 3 === 1
                      ? 'md:col-span-6 lg:col-span-5'
                      : 'md:col-span-6 lg:col-span-12';
                return (
                  <div key={item.id} className={spanClass}>
                    <ActionCard
                      item={item}
                      category="swap"
                      headingLevel="h3"
                      featured={idx === 0}
                      completed={completedSet.has(item.id)}
                      language={language}
                      onToggle={onToggleAction}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION D: MEMBER ADVICE — AVATAR-STYLE CARDS (HORIZONTAL SNAP CAROUSEL ON MOBILE) */}
          {plan.memberAdvice && plan.memberAdvice.length > 0 && (
            <section aria-labelledby="section-members" className="space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-400 to-rose-400 text-slate-950 shadow-[0_10px_28px_-10px_rgba(167,139,250,0.6)]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="section-members"
                    className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
                  >
                    {copy.dashboard.memberTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    {language === 'hi'
                      ? 'घर के प्रत्येक संवेदनशील सदस्य के लिए विशेष सुरक्षा कार्ड'
                      : 'Dedicated protection cards tailored for each sensitive member at home'}
                  </p>
                </div>
              </div>

              {/* Mobile: horizontal snap-scroll carousel; Desktop: spacious 2-col bento */}
              <div className="flex md:grid md:grid-cols-2 gap-4 overflow-x-auto cb-no-scrollbar md:overflow-visible snap-x snap-mandatory pb-2">
                {plan.memberAdvice.map((group, groupIdx) => {
                  const avatar = getMemberAvatarMeta(group.memberGroup);
                  const AvatarIcon = avatar.Icon;
                  return (
                    <motion.div
                      key={`${group.memberGroup}-${groupIdx}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="snap-center shrink-0 w-[calc(100vw-3rem)] max-w-[340px] md:w-auto md:max-w-none cb-card p-5 space-y-4 flex flex-col justify-between"
                    >
                      {/* Avatar Header */}
                      <div className="flex items-start gap-3.5 pb-3.5 border-b cb-divider">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${avatar.grad} ring-4 ${avatar.ring} shadow-md`}
                        >
                          <AvatarIcon className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                            {group.memberGroup}
                          </h3>
                          <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {group.riskNote}
                          </p>
                        </div>
                      </div>

                      {/* Member Specific Actions */}
                      <div className="space-y-3">
                        {(group.advice ?? []).map((item) => (
                          <ActionCard
                            key={item.id}
                            item={item}
                            category="member"
                            completed={completedSet.has(item.id)}
                            language={language}
                            onToggle={onToggleAction}
                          />
                        ))}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION E: LOCAL POLLUTION CONTEXT & ADVISORIES */}
          <section
            aria-labelledby="section-local"
            className="print-surface cb-card p-5 sm:p-7 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-violet-400 text-slate-950 shadow-sm">
                  <Info className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="section-local"
                    className="font-display text-xl font-bold text-slate-900 dark:text-white"
                  >
                    {copy.dashboard.localTitle}
                  </h2>
                </div>
              </div>
              {plan.localContext.groundedWithSearch && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-400/35 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.dashboard.groundedBadge}</span>
                </span>
              )}
            </div>

            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              {plan.localContext.summary}
            </p>

            {plan.localContext.causes && plan.localContext.causes.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {copy.dashboard.causes}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {plan.localContext.causes.map((cause, idx) => (
                    <span key={`${cause}-${idx}`} className="inline-flex items-center gap-3">
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-slate-400">
                          ·
                        </span>
                      )}
                      <span>{cause}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3.5 border-t cb-divider text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {plan.localContext.advisoryNote}
            </div>

            {(() => {
              const safeSources = (plan.localContext.sources ?? []).filter((src) =>
                isSafeHttpUrl(src.uri)
              );
              if (safeSources.length === 0) return null;
              return (
                <div className="pt-3.5 border-t cb-divider space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {copy.dashboard.sourcesHeading}
                  </p>
                  <ul className="flex flex-wrap gap-2" aria-label={copy.dashboard.sourcesHeading}>
                    {safeSources.map((src) => (
                      <li key={src.uri}>
                        <a
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-2xl cb-glass-subtle hover:border-emerald-400/60 hover:text-emerald-700 dark:hover:text-emerald-300 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="max-w-[260px] truncate">{src.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
          </section>

          {/* Inline Safety & Estimates Disclaimer on Plan View */}
          <div className="cb-card-sub px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5 leading-relaxed">
            <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{copy.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
}
