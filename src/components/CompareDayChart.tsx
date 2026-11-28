import { motion } from 'motion/react';
import { BarChart3 } from 'lucide-react';
import type { Language } from '../types';
import type { TrackerStats } from '../utils/airQuality';
import { getCopy } from '../utils/i18n';

interface CompareDayChartProps {
  stats: TrackerStats;
  language: Language;
  headingLevel?: 'h2' | 'h3';
}

export function CompareDayChart({
  stats,
  language,
  headingLevel = 'h2',
}: CompareDayChartProps) {
  const copy = getCopy(language);
  const HeadingTag = headingLevel;
  const maxVal = Math.max(stats.baselinePm25Exposure, 30);

  const bars = [
    {
      id: 'without',
      label: copy.dashboard.withoutPlan,
      value: stats.baselinePm25Exposure,
      sublabel: language === 'hi' ? 'आधार रेखा' : 'Baseline',
      barClass: 'bg-gradient-to-r from-rose-500 to-rose-400',
      pctWidth: 100,
    },
    ...(stats.totalCount > 0
      ? [
          {
            id: 'current',
            label: copy.dashboard.yourProgress,
            value: stats.currentPm25Exposure,
            sublabel:
              stats.exposureReducedPct > 0
                ? language === 'hi'
                  ? `~${stats.exposureReducedPct}% कम`
                  : `~${stats.exposureReducedPct}% lower`
                : language === 'hi'
                  ? 'उपाय टिक करें'
                  : 'Tick actions',
            barClass: 'bg-gradient-to-r from-amber-500 to-amber-400',
            pctWidth: Math.max(12, Math.round((stats.currentPm25Exposure / maxVal) * 100)),
          },
          {
            id: 'full',
            label: copy.dashboard.fullPlan,
            value: stats.potentialPm25Exposure,
            sublabel:
              language === 'hi'
                ? `~${stats.potentialExposureReducedPct}% तक कम`
                : `Up to ~${stats.potentialExposureReducedPct}% lower`,
            barClass: 'bg-gradient-to-r from-emerald-500 to-sky-400',
            pctWidth: Math.max(12, Math.round((stats.potentialPm25Exposure / maxVal) * 100)),
          },
        ]
      : []),
  ];

  return (
    <div className="cb-card p-5 sm:p-6 flex flex-col justify-between h-full gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <HeadingTag className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {copy.dashboard.compareTitle}
          </HeadingTag>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            {copy.dashboard.compareSubtitle}
          </p>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/20 to-sky-400/20 border border-emerald-400/30 text-emerald-700 dark:text-emerald-300">
          <BarChart3 className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
      </div>

      <div className="space-y-4">
        {bars.map((bar) => (
          <div key={bar.id} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">{bar.label}</span>
              <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                <strong className="font-number text-sm font-bold text-slate-900 dark:text-white">
                  {bar.value} µg/m³
                </strong>{' '}
                <span className="text-slate-600 dark:text-slate-300">· {bar.sublabel}</span>
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: bar.pctWidth / 100 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: 'left center' }}
                className={`h-full w-full rounded-full ${bar.barClass}`}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Screen-reader accessible summary table */}
      <table className="sr-only">
        <caption>{copy.dashboard.compareTitle}</caption>
        <thead>
          <tr>
            <th>{language === 'hi' ? 'परिदृश्य' : 'Scenario'}</th>
            <th>{language === 'hi' ? 'अनुमानित PM2.5' : 'Estimated PM2.5'}</th>
            <th>{language === 'hi' ? 'नोट' : 'Note'}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.id}>
              <td>{bar.label}</td>
              <td>{bar.value} µg/m³</td>
              <td>{bar.sublabel}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="pt-3 border-t cb-divider text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
        {language === 'hi'
          ? 'अनुमानित दैनिक मॉडल: वास्तविक बचत मास्क फिटिंग, कमरे की सीलिंग और बाहरी समय पर निर्भर करती है।'
          : 'Modeled daily estimate based on live PM2.5 and selected habits. Actual protection depends on mask fit, sealing, and time outdoors.'}
      </p>
    </div>
  );
}
