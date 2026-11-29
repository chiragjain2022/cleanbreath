import { Clock, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

import { EmptyStateIllustration } from '@/components/ui';
import { getCopy } from '@/i18n';
import type { HourlyForecastPoint, Language } from '@/types';
import { findBestAndWorstWindows, getAqiSeverity } from '@/utils/airQuality';

interface ForecastChartProps {
  hourly: HourlyForecastPoint[];
  language: Language;
}

export function ForecastChart({ hourly, language }: ForecastChartProps) {
  const copy = getCopy(language);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  if (!hourly || hourly.length === 0) {
    return (
      <div className="cb-card p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
        <EmptyStateIllustration kind="forecast-manual" className="w-24 h-[76px] shrink-0" />
        <div className="space-y-1 min-w-0">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {copy.dashboard.forecast24h}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {language === 'hi'
              ? 'मैन्युअल AQI मोड में 24 घंटे का पूर्वानुमान उपलब्ध नहीं है। लाइव पूर्वानुमान के लिए रीफ्रेश करें।'
              : 'Hourly 24-hour forecast is unavailable in manual AQI mode. Refresh live Open-Meteo data when online to view hourly trends.'}
          </p>
        </div>
      </div>
    );
  }

  const maxAqi = Math.max(100, ...hourly.map((h) => h.usAqi));
  const windows = findBestAndWorstWindows(hourly);
  const bestStartIdx = windows.bestStartIdx;
  const bestEndIdx = windows.bestEndIdx;
  const safeSelected = Math.min(selectedIndex, hourly.length - 1);
  const activePoint = hourly[safeSelected] ?? hourly[0];

  return (
    <section
      aria-label={copy.dashboard.forecast24h}
      className="cb-card p-5 sm:p-6 space-y-5"
    >
      {/* Header + Selected Hour Detail */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {copy.dashboard.forecast24h}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
              <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {copy.dashboard.bestWindow}:{' '}
              <span className="font-mono-tabular">{windows.bestWindow}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap">
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {copy.dashboard.worstWindow}:{' '}
              <span className="font-mono-tabular">{windows.worstWindow}</span>
            </span>
          </div>
        </div>

        {activePoint && (
          <div className="inline-flex items-center gap-2.5 text-xs font-mono-tabular cb-glass-subtle rounded-2xl px-3.5 py-2 self-start sm:self-auto whitespace-nowrap">
            <Clock className="h-3.5 w-3.5 text-sky-500 shrink-0" aria-hidden="true" />
            <span className="font-bold text-slate-900 dark:text-white">
              {activePoint.hourLabel}
            </span>
            <span aria-hidden="true" className="opacity-35">
              ·
            </span>
            <span className="text-slate-700 dark:text-slate-200">
              AQI <strong>{Math.round(activePoint.usAqi)}</strong>
            </span>
            <span aria-hidden="true" className="opacity-35">
              ·
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              PM2.5 {activePoint.pm25.toFixed(0)} µg/m³
            </span>
          </div>
        )}
      </div>

      {/* Horizontally Scrollable 24-Hour Timeline of Hour Chips */}
      <div
        role="list"
        aria-label={copy.dashboard.forecast24h}
        className="flex gap-2.5 overflow-x-auto pb-2 pt-3 snap-x snap-mandatory -mx-1 px-1"
      >
        {hourly.map((pt, idx) => {
          const sev = getAqiSeverity(pt.usAqi);
          const isSelected = safeSelected === idx;
          const isBestWindow = bestStartIdx >= 0 && idx >= bestStartIdx && idx <= bestEndIdx;
          const barHeightPct = Math.max(18, Math.round((pt.usAqi / maxAqi) * 100));

          return (
            <div key={pt.time} role="listitem" className="snap-start shrink-0">
              <motion.button
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setSelectedIndex(idx)}
                aria-pressed={isSelected}
                aria-label={`${pt.hourLabel}, AQI ${Math.round(pt.usAqi)}, ${
                  language === 'hi' ? sev.labelHi : sev.labelEn
                }, PM2.5 ${pt.pm25.toFixed(0)} µg/m³${
                  isBestWindow
                    ? language === 'hi'
                      ? ', सबसे सुरक्षित समय'
                      : ', Best outdoor time'
                    : ''
                }`}
                className={`relative w-[76px] sm:w-[82px] min-h-[44px] rounded-2xl p-3 flex flex-col items-center justify-between gap-2.5 border transition-all text-center ${
                  isBestWindow
                    ? 'bg-emerald-500/12 dark:bg-emerald-400/12 border-emerald-400/55 shadow-[0_0_24px_-6px_rgba(52,211,153,0.55)]'
                    : isSelected
                      ? 'bg-slate-900/8 dark:bg-white/12 border-sky-400/60 shadow-sm'
                      : 'cb-glass-subtle hover:border-slate-900/18 dark:hover:border-white/20'
                }`}
              >
                {/* Glowing "Best time" Badge on Best Outdoor Window */}
                {idx === bestStartIdx && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 px-2 py-0.5 text-[9px] font-bold whitespace-nowrap shadow-[0_0_16px_rgba(52,211,153,0.75)]">
                    <Sparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>{language === 'hi' ? 'सर्वोत्तम' : 'Best time'}</span>
                  </span>
                )}

                <span className="text-[11px] font-semibold font-mono-tabular text-slate-600 dark:text-slate-300">
                  {idx === 0 ? (language === 'hi' ? 'अभी' : 'Now') : pt.hourLabel}
                </span>

                {/* Mini vertical AQI severity bar */}
                <div className="h-11 w-2.5 rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden flex items-end">
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: barHeightPct / 100 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.02, 0.35) }}
                    style={{
                      transformOrigin: 'bottom center',
                      backgroundColor: sev.gaugeColor,
                    }}
                    className="w-full h-full rounded-full"
                  />
                </div>

                <div className="space-y-0.5">
                  <span className="block font-number text-base font-bold text-slate-900 dark:text-white leading-none">
                    {Math.round(pt.usAqi)}
                  </span>
                  <span
                    className={`block text-[10px] font-semibold truncate max-w-[64px] ${sev.textClass}`}
                  >
                    {language === 'hi' ? sev.labelHi.split(' ')[0] : sev.labelEn}
                  </span>
                </div>
              </motion.button>
            </div>
          );
        })}
      </div>

      <table className="sr-only">
        <caption>{copy.dashboard.forecast24h}</caption>
        <thead>
          <tr>
            <th scope="col">{language === 'hi' ? 'समय' : 'Hour'}</th>
            <th scope="col">US AQI</th>
            <th scope="col">PM2.5 (µg/m³)</th>
            <th scope="col">{language === 'hi' ? 'श्रेणी' : 'Category'}</th>
          </tr>
        </thead>
        <tbody>
          {hourly.map((point) => {
            const sev = getAqiSeverity(point.usAqi);
            return (
              <tr key={`row-${point.time}`}>
                <th scope="row">{point.hourLabel}</th>
                <td>{Math.round(point.usAqi)}</td>
                <td>{point.pm25.toFixed(0)}</td>
                <td>{language === 'hi' ? sev.labelHi : sev.labelEn}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
