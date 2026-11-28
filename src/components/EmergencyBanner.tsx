import { AlertTriangle, PhoneCall, X } from 'lucide-react';
import { motion } from 'motion/react';
import type { Language } from '../types';
import { getCopy } from '../utils/i18n';

interface EmergencyBannerProps {
  aqiEmergency: boolean;
  symptomEmergency: boolean;
  aqiValue?: number;
  language: Language;
  onDismissSymptom?: () => void;
}

export function EmergencyBanner({
  aqiEmergency,
  symptomEmergency,
  aqiValue,
  language,
  onDismissSymptom,
}: EmergencyBannerProps) {
  if (!aqiEmergency && !symptomEmergency) return null;
  const copy = getCopy(language);

  const title = symptomEmergency
    ? copy.emergency.symptomTitle
    : `${copy.emergency.aqiTitle}${aqiValue != null ? ` · AQI ${Math.round(aqiValue)}` : ''}`;

  return (
    <motion.div
      role="alert"
      aria-live="assertive"
      initial={{ opacity: 0, y: -10, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="relative cb-radius-md p-[1.5px] bg-gradient-to-r from-rose-500 via-amber-400 to-violet-500"
      style={{ boxShadow: 'var(--cb-shadow-glow-rose)' }}
    >
      <div
        className="bg-white/95 dark:bg-[#160D17]/95 backdrop-blur-xl p-4 sm:p-5"
        style={{ borderRadius: 'calc(var(--cb-radius-md) - 1.5px)' }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="relative mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center cb-radius-sm bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              {/* Pulsing severity alert beacon */}
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500 ring-2 ring-white dark:ring-[#160D17]" />
              </span>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 dark:bg-rose-500/20 border border-rose-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                  {language === 'hi' ? 'गंभीर स्वास्थ्य चेतावनी' : 'Health Alert'}
                </span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold leading-snug text-slate-900 dark:text-white">
                {title}
              </h2>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {copy.emergency.body}
              </p>
              <div className="pt-1.5 flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 text-white px-3.5 py-1.5 shadow-sm">
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                  {language === 'hi' ? 'आपातकालीन नंबर: 112' : 'Emergency Helpline: 112'}
                </span>
              </div>
            </div>
          </div>

          {symptomEmergency && !aqiEmergency && onDismissSymptom && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onDismissSymptom}
              aria-label={copy.emergency.dismissSymptom}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 transition-colors shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
