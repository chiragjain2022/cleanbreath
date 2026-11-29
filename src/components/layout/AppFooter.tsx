/**
 * @fileoverview Persistent safety disclaimer and authoritative guideline citation footer.
 */

import { BookOpen, ExternalLink } from 'lucide-react';
import React from 'react';

import { CleanBreathLogoMark } from '@/components/ui';
import { getCopy } from '@/i18n';
import type { Language } from '@/types';

/** Props accepted by `AppFooter`. */
export interface AppFooterProps {
  readonly language: Language;
  readonly onOpenAbout: () => void;
}

const EXTERNAL_REFERENCES = [
  { label: 'WHO AQG 2021', href: 'https://www.who.int/publications/i/item/9789240034228' },
  { label: 'CPCB India', href: 'https://cpcb.nic.in/' },
  { label: 'Open-Meteo', href: 'https://open-meteo.com/en/docs/air-quality-api' },
] as const;

/**
 * Footer citing WHO 2021, India CPCB, and Open-Meteo with medical and estimate disclaimers.
 */
export function AppFooter({ language, onOpenAbout }: AppFooterProps): React.ReactElement {
  const copy = getCopy(language);

  return (
    <footer className="mt-8 cb-card p-4 sm:p-5 text-xs text-slate-600 dark:text-slate-300 space-y-3 leading-relaxed">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b cb-divider">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-sky-500 text-white shrink-0">
            <CleanBreathLogoMark className="h-3.5 w-3.5" />
          </span>
          <span className="font-display font-bold">{copy.brand}</span>
          <span aria-hidden="true" className="text-slate-400">
            ·
          </span>
          <span className="font-normal text-slate-600 dark:text-slate-300">
            {language === 'hi' ? 'अस्वीकरण और डेटा स्रोत' : 'Safety Disclaimer & Guidelines'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          <button
            type="button"
            onClick={onOpenAbout}
            className="no-print min-h-[36px] inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 hover:underline underline-offset-2"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.nav.about}</span>
          </button>

          {EXTERNAL_REFERENCES.map((reference) => (
            <a
              key={reference.href}
              href={reference.href}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-300 underline-offset-2 hover:underline"
            >
              <span>{reference.label}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
      <p>{copy.disclaimer}</p>
    </footer>
  );
}
