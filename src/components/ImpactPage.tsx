import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Calculator,
  ChevronDown,
  Info,
  Leaf,
  Scale,
  ShieldCheck,
  TrendingUp,
  Users,
  Wind,
} from 'lucide-react';
import type { AirQualityData, Language, TrackerState, UserProfile } from '../types';
import { getTodayDateKey, type TrackerStats } from '../utils/airQuality';
import {
  buildExposureComparisonData,
  buildWeeklyScoreSeries,
  calculateCommunityMultiplier,
  calculateExposureSources,
  COMMUNITY_DUST_NO_BURN_G_PER_FAMILY_DAY,
  COMMUNITY_PM25_G_PER_KG_CO2,
  computeDailyScore,
  WINTER_MONTH_DAYS,
} from '../utils/impactAnalytics';
import { getCopy } from '../utils/i18n';
import { AnimatedNumber } from './VisualPrimitives';

interface ImpactPageProps {
  profile: UserProfile;
  airQuality: AirQualityData | null;
  aqiLoading?: boolean;
  trackerState: TrackerState;
  stats: TrackerStats;
  language: Language;
  darkMode: boolean;
  onGoToTracker: () => void;
}

export function ImpactPage({
  profile,
  airQuality,
  aqiLoading = false,
  trackerState,
  stats,
  language,
  darkMode,
  onGoToTracker,
}: ImpactPageProps) {
  const copy = getCopy(language);
  const [horizon, setHorizon] = useState<'daily' | 'monthly'>('monthly');
  const [communityBasis, setCommunityBasis] = useState<'today' | 'fullPlan'>(() =>
    stats.completedCount > 0 ? 'today' : 'fullPlan'
  );
  const [formulaOpen, setFormulaOpen] = useState(false);

  const rawBaselinePm25 = airQuality?.pm25 ?? stats.baselinePm25Exposure ?? 90;
  const baselinePm25 = Number.isFinite(rawBaselinePm25)
    ? Math.max(0, Math.round(rawBaselinePm25))
    : 90;
  const todayKey = getTodayDateKey();
  const todayScore = computeDailyScore(stats.exposureReducedPct, stats.co2AvoidedKg);

  const exposureSources = useMemo(
    () => calculateExposureSources(profile, airQuality, language),
    [profile, airQuality, language]
  );

  const comparisonData = useMemo(
    () => buildExposureComparisonData(stats, baselinePm25, language),
    [stats, baselinePm25, language]
  );

  const activeBasis: 'today' | 'fullPlan' =
    communityBasis === 'today' && stats.completedCount > 0 ? 'today' : 'fullPlan';

  const community = useMemo(
    () => calculateCommunityMultiplier(stats, profile, baselinePm25, activeBasis, 100),
    [stats, profile, baselinePm25, activeBasis]
  );

  const weeklyScores = useMemo(
    () => buildWeeklyScoreSeries(todayKey, trackerState, todayScore, language),
    [todayKey, trackerState, todayScore, language]
  );

  const axisTextColor = darkMode ? '#94a3b8' : '#475569';
  const gridStrokeColor = darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
    borderColor: darkMode ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)',
    borderRadius: '16px',
    fontSize: '12px',
    color: darkMode ? '#F8FAFC' : '#0B1220',
    boxShadow: '0 16px 36px -12px rgba(0, 0, 0, 0.35)',
  };

  const displayCo2 = horizon === 'monthly' ? community.monthlyCo2Kg : community.dailyCo2Kg;
  const displayPm25 = horizon === 'monthly' ? community.monthlyPm25Kg : community.dailyPm25Kg;
  const horizonUnit =
    horizon === 'monthly'
      ? language === 'hi'
        ? '/ 30 दिन (अनुमान)'
        : '/ 30 days (est.)'
      : language === 'hi'
        ? '/ दिन (अनुमान)'
        : '/ day (est.)';

  // "Your family vs average" comparison derived directly from live baseline vs your active/potential plan
  const projectedFullPlan = comparisonData[2];
  const yourFamilyPm25 =
    stats.completedCount > 0
      ? stats.currentPm25Exposure
      : stats.potentialExposureReducedPct > 0
        ? stats.potentialPm25Exposure
        : (projectedFullPlan?.pm25 ?? stats.potentialPm25Exposure);
  const yourAdvantagePct =
    stats.completedCount > 0
      ? stats.exposureReducedPct
      : stats.potentialExposureReducedPct > 0
        ? stats.potentialExposureReducedPct
        : (projectedFullPlan?.reductionPct ?? 0);

  return (
    <div className="space-y-6">
      {/* Page Header & Estimate Notice */}
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {copy.impact.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.impact.subtitle}
          </p>
        </div>

        <div className="cb-card-sub inline-flex items-start gap-2 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300 self-start">
          <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{copy.impact.estimateNotice}</span>
        </div>
      </div>

      {/* Shimmer Loading Skeletons */}
      {aqiLoading && !airQuality ? (
        <div className="space-y-6" aria-busy="true" aria-label={copy.dashboard.loadingAqi}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="cb-card p-5 space-y-3">
                <div className="cb-shimmer h-4 w-28 rounded-lg" />
                <div className="cb-shimmer h-10 w-32 rounded-xl" />
                <div className="cb-shimmer h-3.5 w-40 rounded-lg" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[0, 1].map((i) => (
              <div key={i} className="cb-card p-6 space-y-4">
                <div className="cb-shimmer h-5 w-48 rounded-lg" />
                <div className="cb-shimmer h-56 w-full rounded-2xl" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Hero Animated Count-Up KPIs + "Your family vs average" Comparison Card */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="md:col-span-4 cb-card p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {copy.tracker.exposureReduced}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div>
                <AnimatedNumber
                  value={stats.exposureReducedPct}
                  prefix="~"
                  suffix="%"
                  className="font-number text-3xl sm:text-4xl xl:text-5xl font-bold text-slate-900 dark:text-white leading-none whitespace-nowrap"
                />
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  {language === 'hi'
                    ? `पूर्ण योजना क्षमता: ~${stats.potentialExposureReducedPct}% (अनुमान)`
                    : `Full-plan potential: ~${stats.potentialExposureReducedPct}% (est.)`}
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.05 }}
              className="md:col-span-3 cb-card p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {copy.tracker.co2Avoided}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
                  <Leaf className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div>
                <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                  <AnimatedNumber
                    value={stats.co2AvoidedKg}
                    decimals={1}
                    className="font-number text-3xl sm:text-4xl xl:text-5xl font-bold text-slate-900 dark:text-white leading-none"
                  />
                  <span className="font-display text-base sm:text-lg font-semibold text-slate-500 dark:text-slate-400">
                    kg
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  {language === 'hi'
                    ? `संभावित: ${stats.potentialCo2AvoidedKg.toFixed(1)} kg CO₂`
                    : `Potential today: ${stats.potentialCo2AvoidedKg.toFixed(1)} kg CO₂`}
                </p>
              </div>
            </motion.div>

            {/* "Your family vs average" Comparison Card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="md:col-span-5 cb-card p-5 flex flex-col justify-between gap-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {language === 'hi'
                      ? 'आपका परिवार बनाम शहर का औसत'
                      : 'Your Family vs City Average'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {stats.completedCount > 0
                      ? language === 'hi'
                        ? 'आज के पूर्ण किए गए उपायों पर आधारित (अनुमान)'
                        : 'Based on your completed actions today (est.)'
                      : language === 'hi'
                        ? 'CleanBreath योजना अपनाने पर अनुमानित अंतर'
                        : 'Projected with your CleanBreath plan (est.)'}
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
                  <Scale className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      {profile.location.name} {language === 'hi' ? 'औसत (बिना योजना)' : 'average'}
                    </span>
                    <span className="font-mono-tabular font-bold text-rose-600 dark:text-rose-300">
                      ~{baselinePm25} µg/m³
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden">
                    <div className="h-full w-full rounded-full bg-gradient-to-r from-rose-500 to-rose-400" />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {language === 'hi' ? 'आपका परिवार' : 'Your family'} (−{yourAdvantagePct}%{' '}
                      {language === 'hi' ? 'अनुमान' : 'est.'})
                    </span>
                    <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300">
                      ~{yourFamilyPm25} µg/m³
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{
                        scaleX: Math.max(0.15, Math.min(1, yourFamilyPm25 / Math.max(1, baselinePm25))),
                      }}
                      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'left center' }}
                      className="h-full w-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* (3) "If 100 families in your area did this" Community Multiplier Card */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34 }}
            aria-labelledby="impact-community-heading"
            className="cb-card-hero p-5 sm:p-6 space-y-5 relative overflow-hidden"
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                  <Users className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold">
                    {profile.location.name} · 100 {language === 'hi' ? 'परिवार' : 'Households'}
                  </span>
                </div>
                <h2
                  id="impact-community-heading"
                  className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  {copy.impact.communityTitle}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                  {copy.impact.communitySubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  role="group"
                  aria-label={copy.a11y.communityTimeframe}
                  className="cb-glass-subtle inline-flex rounded-2xl p-1"
                >
                  {(
                    [
                      ['daily', copy.impact.horizonDaily],
                      ['monthly', copy.impact.horizonMonthly],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setHorizon(key)}
                      aria-pressed={horizon === key}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        horizon === key
                          ? 'bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {stats.completedCount > 0 && (
                  <div
                    role="group"
                    aria-label={copy.a11y.communityBasis}
                    className="cb-glass-subtle inline-flex rounded-2xl p-1"
                  >
                    {(
                      [
                        ['today', copy.impact.basisToday],
                        ['fullPlan', copy.impact.basisFullPlan],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCommunityBasis(key)}
                        aria-pressed={activeBasis === key}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                          activeBasis === key
                            ? 'bg-slate-900 text-white dark:bg-white/15 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="cb-radius-sm bg-emerald-500/10 border border-emerald-400/25 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <span>{copy.impact.co2MetricLabel}</span>
                  <Leaf className="h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-2 font-number text-3xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={displayCo2} prefix="~" />{' '}
                  <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    kg CO₂
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {horizonUnit} · ~{community.perFamilyCo2Kg}{' '}
                  {language === 'hi' ? 'kg/घर/दिन' : 'kg/home/day'}
                </p>
              </div>

              <div className="cb-radius-sm bg-sky-500/10 border border-sky-400/25 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-sky-800 dark:text-sky-300">
                  <span>{copy.impact.pm25MetricLabel}</span>
                  <Wind className="h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-2 font-number text-3xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber
                    value={displayPm25}
                    decimals={displayPm25 < 1 ? 2 : 1}
                    prefix="~"
                  />{' '}
                  <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    kg PM2.5
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {horizonUnit} ·{' '}
                  {language === 'hi' ? 'उत्सर्जन में कमी (अनुमान)' : 'tailpipe & fuel smoke avoided'}
                </p>
              </div>

              <div className="cb-radius-sm bg-violet-500/10 border border-violet-400/25 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-violet-800 dark:text-violet-300">
                  <span>{copy.impact.exposureMetricLabel}</span>
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-2 font-number text-3xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={community.perFamilyExposureDropPct} prefix="~" suffix="%" />
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  ~{community.perFamilyPm25SavedUg} µg/m³ eq.{' '}
                  {language === 'hi' ? 'कम संपर्क (अनुमान)' : 'lower daily dose (est.)'}
                </p>
              </div>
            </div>
          </motion.section>

          {/* (1) Donut Chart (Rounded Segments) + (2) Bar Chart (Rounded Gradient Tops) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section
              aria-labelledby="impact-donut-heading"
              className="cb-card p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <h2
                  id="impact-donut-heading"
                  className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  {copy.impact.donutTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {copy.impact.donutSubtitle}
                </p>
              </div>

              <div className="relative h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={exposureSources}
                      dataKey="percentage"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={64}
                      outerRadius={96}
                      paddingAngle={4}
                      cornerRadius={8}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {exposureSources.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(
                        value: unknown,
                        _name: unknown,
                        props: { payload?: { estimatedPm25?: number; label?: string } }
                      ) => [
                        `~${value}% (~${props?.payload?.estimatedPm25 ?? 0} µg/m³ ${language === 'hi' ? 'अनुमान' : 'est.'})`,
                        props?.payload?.label ?? '',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-number text-3xl font-bold text-slate-900 dark:text-white leading-none">
                    {baselinePm25}
                  </span>
                  <span className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    µg/m³ PM2.5
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {language === 'hi' ? 'अनुमानित आधार' : 'est. baseline'}
                  </span>
                </div>
              </div>

              {/* Screen-reader accessible table for Exposure Sources chart */}
              <table className="sr-only">
                <caption>{copy.impact.donutTitle}</caption>
                <thead>
                  <tr>
                    <th scope="col">{language === 'hi' ? 'स्रोत' : 'Source'}</th>
                    <th scope="col">{language === 'hi' ? 'हिस्सा (अनुमान)' : 'Share (est.)'}</th>
                    <th scope="col">PM2.5 (µg/m³)</th>
                  </tr>
                </thead>
                <tbody>
                  {exposureSources.map((src) => (
                    <tr key={`sr-${src.key}`}>
                      <td>{src.label}</td>
                      <td>~{src.percentage}%</td>
                      <td>~{src.estimatedPm25} µg/m³</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t cb-divider">
                {exposureSources.map((src) => (
                  <div
                    key={src.key}
                    className="flex items-start gap-2.5 cb-card-sub p-2.5"
                  >
                    <span
                      className="mt-1 h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: src.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {src.label}
                        </span>
                        <span className="font-number text-xs font-bold text-slate-900 dark:text-white shrink-0">
                          ~{src.percentage}%
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                        {src.driverNote}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* (2) Exposure With vs. Without Plan (Gradient BarChart with Rounded Tops) */}
            <section
              aria-labelledby="impact-bar-heading"
              className="cb-card p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <h2
                  id="impact-bar-heading"
                  className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  {copy.impact.barTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {copy.impact.barSubtitle}
                </p>
              </div>

              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonData}
                    margin={{ top: 12, right: 12, left: 6, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="cbBarWithout" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FB7185" stopOpacity={1} />
                        <stop offset="100%" stopColor="#E11D48" stopOpacity={0.7} />
                      </linearGradient>
                      <linearGradient id="cbBarCurrent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FBBF24" stopOpacity={1} />
                        <stop offset="100%" stopColor="#D97706" stopOpacity={0.7} />
                      </linearGradient>
                      <linearGradient id="cbBarFull" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34D399" stopOpacity={1} />
                        <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.75} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStrokeColor} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: axisTextColor, fontSize: 12, fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={58}
                      tick={{ fill: axisTextColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      unit=" µg/m³"
                    />
                    <Tooltip
                      cursor={{ fill: darkMode ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)' }}
                      contentStyle={tooltipStyle}
                      formatter={(
                        value: unknown,
                        _name: unknown,
                        props: { payload?: { reductionPct?: number } }
                      ) => {
                        const drop = props?.payload?.reductionPct ?? 0;
                        return [
                          language === 'hi'
                            ? `~${value} µg/m³ समतुल्य${drop > 0 ? ` (~${drop}% कम अनुमान)` : ' (आधार अनुमान)'}`
                            : `~${value} µg/m³ eq.${drop > 0 ? ` (~${drop}% lower est.)` : ' (baseline est.)'}`,
                          language === 'hi' ? 'अनुमानित PM2.5 संपर्क' : 'Estimated PM2.5 Exposure',
                        ];
                      }}
                    />
                    <Bar
                      dataKey="pm25"
                      radius={[14, 14, 4, 4]}
                      maxBarSize={68}
                      isAnimationActive={false}
                    >
                      {comparisonData.map((entry, index) => (
                        <Cell
                          key={entry.id}
                          fill={
                            index === 0
                              ? 'url(#cbBarWithout)'
                              : index === 1
                                ? 'url(#cbBarCurrent)'
                                : 'url(#cbBarFull)'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Screen-reader accessible table for Exposure Comparison chart */}
              <table className="sr-only">
                <caption>{copy.impact.barTitle}</caption>
                <thead>
                  <tr>
                    <th scope="col">{language === 'hi' ? 'स्थिति' : 'Scenario'}</th>
                    <th scope="col">PM2.5 (µg/m³)</th>
                    <th scope="col">{language === 'hi' ? 'कमी (अनुमान)' : 'Reduction (est.)'}</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonData.map((item) => (
                    <tr key={`sr-${item.id}`}>
                      <td>{item.label}</td>
                      <td>~{item.pm25} µg/m³</td>
                      <td>
                        {item.reductionPct > 0
                          ? `−${item.reductionPct}%`
                          : language === 'hi'
                            ? 'आधार'
                            : 'Baseline'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5 pt-2.5 border-t cb-divider">
                {comparisonData.map((item) => {
                  const badgeColorClass =
                    item.id === 'without'
                      ? 'text-rose-700 dark:text-rose-300'
                      : item.reductionPct > 0
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-800 dark:text-amber-300';
                  return (
                    <div
                      key={item.id}
                      className="cb-card-sub px-3 py-2.5 sm:p-2.5 min-w-0 flex items-center justify-between sm:block sm:text-center gap-2"
                    >
                      <p className="text-xs sm:text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                        {item.label}
                      </p>
                      <div className="flex items-baseline sm:block gap-2 shrink-0">
                        <p className="sm:mt-1 font-number text-sm sm:text-base font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          ~{item.pm25}{' '}
                          <span className="text-[11px] font-normal">µg/m³</span>
                        </p>
                        <p className={`text-[11px] font-semibold whitespace-nowrap ${badgeColorClass}`}>
                          {item.reductionPct > 0
                            ? `−${item.reductionPct}% ${language === 'hi' ? 'अनुमान' : 'est.'}`
                            : language === 'hi'
                              ? 'आधार अनुमान'
                              : 'Baseline est.'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* (4) Weekly CleanBreath Score Area Chart with Gradient Fill */}
          <section
            aria-labelledby="impact-line-heading"
            className="cb-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-emerald-500" aria-hidden="true" />
                  <h2
                    id="impact-line-heading"
                    className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
                  >
                    {copy.impact.lineTitle}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {copy.impact.lineSubtitle}
                </p>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-auto">
                <div className="text-right">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {copy.impact.todayScoreLabel}
                  </p>
                  <p className="font-number text-xl font-bold text-emerald-700 dark:text-emerald-300 leading-tight">
                    <AnimatedNumber value={todayScore} />
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {' '}
                      {language === 'hi' ? '/ 100 अनुमान' : '/ 100 est.'}
                    </span>
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={onGoToTracker}
                  className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm"
                >
                  <span>{copy.impact.tickMoreCta}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </motion.button>
              </div>
            </div>

            <div className="h-[248px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={weeklyScores}
                  margin={{ top: 14, right: 18, left: -12, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="cbScoreAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34D399" stopOpacity={0.42} />
                      <stop offset="65%" stopColor="#38BDF8" stopOpacity={0.14} />
                      <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="cbScoreStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#34D399" />
                      <stop offset="100%" stopColor="#38BDF8" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStrokeColor} />
                  <XAxis
                    dataKey="dayShort"
                    tick={{ fill: axisTextColor, fontSize: 12, fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: axisTextColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(
                      value: unknown,
                      _name: unknown,
                      props: { payload?: { actionsCount?: number; dateKey?: string } }
                    ) => [
                      `${value} ${language === 'hi' ? '/ 100 अनुमान' : '/ 100 est.'} (${props?.payload?.actionsCount ?? 0} ${copy.impact.actionsCompletedLabel})`,
                      props?.payload?.dateKey ?? '',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="url(#cbScoreStroke)"
                    strokeWidth={3}
                    fill="url(#cbScoreAreaFill)"
                    isAnimationActive={false}
                    dot={{
                      r: 5,
                      fill: '#34D399',
                      strokeWidth: 2.5,
                      stroke: darkMode ? '#0B1220' : '#FFFFFF',
                    }}
                    activeDot={{ r: 7, fill: '#38BDF8', strokeWidth: 2, stroke: '#FFFFFF' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Screen-reader accessible table for Weekly Score chart */}
            <table className="sr-only">
              <caption>{copy.impact.lineTitle}</caption>
              <thead>
                <tr>
                  <th scope="col">{language === 'hi' ? 'दिन' : 'Day'}</th>
                  <th scope="col">{language === 'hi' ? 'स्कोर (0–100 अनुमान)' : 'Score (0–100 est.)'}</th>
                  <th scope="col">{copy.impact.actionsCompletedLabel}</th>
                </tr>
              </thead>
              <tbody>
                {weeklyScores.map((pt) => (
                  <tr key={`sr-${pt.dateKey}`}>
                    <td>
                      {pt.dayShort} ({pt.dateKey})
                    </td>
                    <td>{pt.score} / 100</td>
                    <td>{pt.actionsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {weeklyScores.every((d) => d.score === 0) && (
              <div className="cb-card-sub px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {language === 'hi'
                    ? 'अपना पहला 7-दिन का ट्रेंड शुरू करने के लिए ट्रैकर में आज का कम से कम एक उपाय पूरा चिह्नित करें।'
                    : 'Tick off your first habit in the Tracker to start building your 7-day CleanBreath trend.'}
                </span>
              </div>
            )}
          </section>

          {/* Expandable "How we calculate this" Formula & Assumptions Section */}
          <section
            aria-labelledby="how-calc-heading"
            className="cb-card overflow-hidden"
          >
            <button
              type="button"
              id="how-calc-heading"
              aria-expanded={formulaOpen}
              aria-controls="how-calc-panel"
              onClick={() => setFormulaOpen((open) => !open)}
              className="w-full min-h-[60px] px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/20 to-sky-400/20 border border-emerald-400/30 text-emerald-700 dark:text-emerald-300">
                  <Calculator className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block font-display text-base font-bold text-slate-900 dark:text-white">
                    {copy.impact.howCalcTitle}
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-300">
                    {copy.impact.howCalcSubtitle}
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`h-5 w-5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ${
                  formulaOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence initial={false}>
              {formulaOpen && (
                <motion.div
                  id="how-calc-panel"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24 }}
                  className="overflow-hidden"
                >
                  <div className="px-5 sm:px-6 pb-6 pt-3 border-t cb-divider space-y-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="cb-card-sub p-4 space-y-1.5">
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          1. {copy.impact.donutTitle}
                        </h3>
                        <p>
                          {language === 'hi'
                            ? 'हम आपके लाइव Open-Meteo PM2.5 स्तर, घर की सीलिंग (कम सील ×1.35, स्वतंत्र मकान ×1.10, अपार्टमेंट ×0.92), HEPA प्यूरीफायर (×0.70), दैनिक यात्रा, खाना पकाने के ईंधन और हीटिंग के तरीके के आधार पर चार स्रोतों को भार देते हैं और उन्हें 100% में सामान्यीकृत करते हैं।'
                            : 'Each source receives a profile-based weight: Outdoor Air scales with live Open-Meteo PM2.5, home sealing (drafty ×1.35, independent house ×1.10, apartment ×0.92), and HEPA purifier use (×0.70); Traffic reflects commute mode; Cooking and Heating reflect fuel combustion intensity. Weights are normalized to 100%.'}
                        </p>
                      </div>

                      <div className="cb-card-sub p-4 space-y-1.5">
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          2. {copy.impact.barTitle}
                        </h3>
                        <p>
                          {language === 'hi'
                            ? 'अनेक आदतों का संयुक्त प्रभाव घटते प्रतिफल (diminishing returns) सूत्र से निकाला जाता है: 1 − ∏(1 − 0.55 × rᵢ), जिसे अधिकतम 75% पर सीमित रखा गया है क्योंकि घर के अंदर भी कुछ बाहरी हवा प्रवेश करती है।'
                            : 'Stacked protective habits use a conservative multiplicative diminishing-returns model: Reduction = 1 − ∏(1 − 0.55 × rᵢ), capped at 75% maximum reduction to reflect real-world indoor air infiltration and mask-fit variance.'}
                        </p>
                      </div>

                      <div className="cb-card-sub p-4 space-y-1.5">
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          3. {copy.impact.communityTitle}
                        </h3>
                        <p>
                          {language === 'hi'
                            ? `CO₂ बचत = 100 × प्रति परिवार दैनिक kg CO₂। PM2.5 उत्सर्जन कमी = 100 × (CO₂ kg × ${COMMUNITY_PM25_G_PER_KG_CO2} g/kg + ${COMMUNITY_DUST_NO_BURN_G_PER_FAMILY_DAY} g धूल/नो-बर्निंग कारक) ÷ 1000। 30-दिन के दृश्य के लिए इसे ${WINTER_MONTH_DAYS} से गुणा किया जाता है।`
                            : `Community CO₂ avoided = 100 × per-family daily kg CO₂ saved. Community PM2.5 emissions avoided = 100 × (CO₂_kg × ${COMMUNITY_PM25_G_PER_KG_CO2} g/kg urban fuel factor + up to ${COMMUNITY_DUST_NO_BURN_G_PER_FAMILY_DAY} g dust/no-burning habit factor) ÷ 1000. The 30-day winter view multiplies daily totals by ${WINTER_MONTH_DAYS}.`}
                        </p>
                      </div>

                      <div className="cb-card-sub p-4 space-y-1.5">
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          4. {copy.impact.lineTitle}
                        </h3>
                        <p>
                          {language === 'hi'
                            ? 'दैनिक स्कोर (0–100) = min(100, अनुमानित PM2.5 बचाव % [अधिकतम 75 अंक] + min(25, बचाया गया CO₂ kg × 6))। यह केवल आपके डिवाइस के localStorage में सुरक्षित रहता है।'
                            : 'Daily CleanBreath Score (0–100) = min(100, Exposure Reduction % [up to 75 pts] + min(25, CO₂ Avoided kg × 6)). Scores are stored strictly in your browser localStorage and never uploaded.'}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      {language === 'hi'
                        ? 'नोट: ये सभी मॉडल किए गए शैक्षिक अनुमान हैं। वास्तविक व्यक्तिगत संपर्क हवा के बहाव, घर के वेंटिलेशन, मास्क की फिटिंग और स्थानीय यातायात पर निर्भर करता है।'
                        : 'Note: All numbers are modeled educational estimates based on open air-quality baselines and conservative urban emission factors. Actual personal exposure depends on local wind dispersion, mask seal, and room ventilation.'}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </>
      )}
    </div>
  );
}
