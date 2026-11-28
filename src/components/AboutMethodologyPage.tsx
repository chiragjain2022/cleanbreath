import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Database,
  ExternalLink,
  HeartPulse,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Language } from '../types';
import { getCopy } from '../utils/i18n';

interface AboutMethodologyPageProps {
  language: Language;
  onGoToPlan: () => void;
  onClearData?: () => void;
}

const WHO_THRESHOLDS = [
  {
    pollutant: 'PM2.5',
    averagingEn: '24-hour mean',
    averagingHi: '24-घंटे औसत',
    who2021: '15 µg/m³',
    cpcbIndia: '60 µg/m³',
  },
  {
    pollutant: 'PM2.5',
    averagingEn: 'Annual mean',
    averagingHi: 'वार्षिक औसत',
    who2021: '5 µg/m³',
    cpcbIndia: '40 µg/m³',
  },
  {
    pollutant: 'PM10',
    averagingEn: '24-hour mean',
    averagingHi: '24-घंटे औसत',
    who2021: '45 µg/m³',
    cpcbIndia: '100 µg/m³',
  },
  {
    pollutant: 'PM10',
    averagingEn: 'Annual mean',
    averagingHi: 'वार्षिक औसत',
    who2021: '15 µg/m³',
    cpcbIndia: '60 µg/m³',
  },
  {
    pollutant: 'NO₂',
    averagingEn: '24-hour mean',
    averagingHi: '24-घंटे औसत',
    who2021: '25 µg/m³',
    cpcbIndia: '80 µg/m³',
  },
];

const CPCB_BANDS = [
  { band: '0 – 50', labelEn: 'Good', labelHi: 'अच्छी', color: 'bg-emerald-400' },
  { band: '51 – 100', labelEn: 'Satisfactory', labelHi: 'संतोषजनक', color: 'bg-lime-400' },
  { band: '101 – 200', labelEn: 'Moderate', labelHi: 'मध्यम', color: 'bg-amber-400' },
  { band: '201 – 300', labelEn: 'Poor', labelHi: 'खराब', color: 'bg-orange-500' },
  { band: '301 – 400', labelEn: 'Very Poor', labelHi: 'बहुत खराब', color: 'bg-rose-500' },
  { band: '401 – 500', labelEn: 'Severe', labelHi: 'गंभीर', color: 'bg-violet-500' },
];

export function AboutMethodologyPage({
  language,
  onGoToPlan,
  onClearData,
}: AboutMethodologyPageProps) {
  const copy = getCopy(language);
  const [standardView, setStandardView] = useState<'both' | 'who' | 'cpcb'>('both');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const rows = useMemo(() => WHO_THRESHOLDS, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-violet-500 text-white shadow-[0_8px_24px_-6px_rgba(56,189,248,0.5)]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {copy.about.eyebrow}
            </p>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {copy.about.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
              {copy.about.subtitle}
            </p>
          </div>
        </div>

        <motion.button
          whileTap={{ scale: 0.96 }}
          type="button"
          onClick={onGoToPlan}
          className="cb-glass min-h-[44px] px-4 rounded-xl hover:bg-white/80 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.about.backToPlan}</span>
        </motion.button>
      </div>

      {/* Mission & Core Safeguards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: copy.about.card1Title,
            body: copy.about.card1Body,
            Icon: Database,
            gradient: 'from-sky-400 to-indigo-500',
          },
          {
            title: copy.about.card2Title,
            body: copy.about.card2Body,
            Icon: HeartPulse,
            gradient: 'from-rose-400 to-amber-500',
          },
          {
            title: copy.about.card3Title,
            body: copy.about.card3Body,
            Icon: Lock,
            gradient: 'from-emerald-400 to-teal-500',
          },
        ].map(({ title, body, Icon, gradient }) => (
          <div key={title} className="cb-card p-5 space-y-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-sm`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {body}
            </p>
          </div>
        ))}
      </div>

      {/* WHO (2021) vs CPCB India Air Quality Guidelines */}
      <section
        aria-labelledby="guidelines-heading"
        className="cb-card p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-white shrink-0">
                <Scale className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <h2
                id="guidelines-heading"
                className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white"
              >
                {copy.about.guidelinesTitle}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {copy.about.guidelinesSubtitle}
            </p>
          </div>

          <div
            role="group"
            aria-label={copy.a11y.filterStandards}
            className="cb-glass-subtle inline-flex rounded-full p-1 self-start"
          >
            {(
              [
                ['both', language === 'hi' ? 'दोनों' : 'Compare'],
                ['who', 'WHO 2021'],
                ['cpcb', 'CPCB India'],
              ] as const
            ).map(([key, label]) => {
              const active = standardView === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStandardView(key)}
                  aria-pressed={active}
                  className={`relative min-h-[40px] px-3.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                    active ? 'text-white' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="about-standard-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto cb-no-scrollbar">
          <table className="w-full min-w-[280px] text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b cb-divider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-2 sm:pr-3 font-semibold">{language === 'hi' ? 'प्रदूषक' : 'Pollutant'}</th>
                <th className="py-2.5 px-2 sm:px-3 font-semibold">{language === 'hi' ? 'अवधि' : 'Averaging'}</th>
                {(standardView === 'both' || standardView === 'who') && (
                  <th className="py-2.5 px-2 sm:px-3 font-semibold">WHO (2021)</th>
                )}
                {(standardView === 'both' || standardView === 'cpcb') && (
                  <th className="py-2.5 pl-2 sm:pl-3 font-semibold">CPCB (India)</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
              {rows.map((row) => (
                <tr key={`${row.pollutant}-${row.averagingEn}`} className="text-slate-800 dark:text-slate-200">
                  <td className="py-3 pr-2 sm:pr-3 font-display font-bold whitespace-nowrap">{row.pollutant}</td>
                  <td className="py-3 px-2 sm:px-3 text-slate-600 dark:text-slate-300">
                    {language === 'hi' ? row.averagingHi : row.averagingEn}
                  </td>
                  {(standardView === 'both' || standardView === 'who') && (
                    <td className="py-3 px-2 sm:px-3 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                      {row.who2021}
                    </td>
                  )}
                  {(standardView === 'both' || standardView === 'cpcb') && (
                    <td className="py-3 pl-2 sm:pl-3 font-mono-tabular font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                      {row.cpcbIndia}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* CPCB NAQI Bands */}
        <div className="pt-4 border-t cb-divider space-y-3">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {language === 'hi'
              ? 'CPCB भारत राष्ट्रीय AQI श्रेणियां (और सर्दियों में CAQM GRAP चरण)'
              : 'CPCB India National AQI Categories (basis for CAQM winter GRAP stages)'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {CPCB_BANDS.map((item) => (
              <div
                key={item.band}
                className="cb-card-sub p-3 flex items-center gap-2.5"
              >
                <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${item.color}`} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {language === 'hi' ? item.labelHi : item.labelEn}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {item.band}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.about.aqiScaleNote}
          </p>
        </div>

        {/* Official Citations */}
        <div className="pt-4 border-t cb-divider space-y-2.5">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {language === 'hi' ? 'प्राथमिक संदर्भ और मानक' : 'Primary Guideline References'}
          </p>
          <ul className="flex flex-wrap gap-2">
            {[
              {
                href: 'https://www.who.int/publications/i/item/9789240034228',
                label: 'WHO Global Air Quality Guidelines (2021)',
              },
              {
                href: 'https://cpcb.nic.in/National-Air-Quality-Index/',
                label: 'CPCB India — National Air Quality Index',
              },
              {
                href: 'https://open-meteo.com/en/docs/air-quality-api',
                label: 'Open-Meteo Air Quality API',
              },
            ].map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cb-glass-subtle min-h-[44px] inline-flex items-center gap-1.5 rounded-xl hover:border-emerald-400/50 hover:text-emerald-700 dark:hover:text-emerald-300 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{link.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Estimation Methodology Summary */}
      <section
        aria-labelledby="methodology-summary-heading"
        className="cb-card p-5 sm:p-6 space-y-3"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-400 to-sky-500 text-white shrink-0">
            <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <h2
            id="methodology-summary-heading"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
          >
            {copy.about.methodologyTitle}
          </h2>
        </div>
        <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          {[copy.about.methodPoint1, copy.about.methodPoint2, copy.about.methodPoint3].map(
            (point, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <ShieldCheck
                  className="h-4 w-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            )
          )}
        </ul>
      </section>

      {/* Privacy & Local Data Management */}
      <section
        aria-labelledby="privacy-data-heading"
        className="cb-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white">
              <Lock className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2
                id="privacy-data-heading"
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
              >
                {copy.about.privacyTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {copy.about.privacyBody}
              </p>
            </div>
          </div>

          {onClearData && !confirmClearOpen && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="min-h-[44px] px-4 rounded-xl border border-rose-400/45 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-200 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap self-start shrink-0 transition-colors"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{copy.about.clearDataBtn}</span>
            </button>
          )}
        </div>

        {onClearData && confirmClearOpen && (
          <div
            role="alertdialog"
            aria-labelledby="clear-data-confirm-title"
            aria-describedby="clear-data-confirm-desc"
            className="cb-radius-sm border border-rose-400/45 bg-rose-500/10 p-4 space-y-3"
          >
            <div className="space-y-1">
              <h3
                id="clear-data-confirm-title"
                className="font-display text-sm font-bold text-rose-900 dark:text-rose-100"
              >
                {copy.about.clearDataConfirmTitle}
              </h3>
              <p
                id="clear-data-confirm-desc"
                className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed"
              >
                {copy.about.clearDataConfirmDesc}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmClearOpen(false);
                  onClearData();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.about.clearDataConfirmYes}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[44px] px-4 rounded-xl cb-glass-subtle text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                {copy.dashboard.cancel}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
