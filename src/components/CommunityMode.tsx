import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  GraduationCap,
  Info,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  AirQualityData,
  CommunityAudience,
  CommunityPlan,
  Language,
  UserProfile,
} from '../types';
import { generateCommunityPlan, isRequestCancelled } from '../services/api';
import { getCopy } from '../utils/i18n';
import { useToast } from './ToastSystem';
import { EmptyStateIllustration } from './EmptyStateIllustration';

interface CommunityModeProps {
  profile: UserProfile;
  airQuality: AirQualityData | null;
  language: Language;
  communityPlan: CommunityPlan | null;
  onCommunityPlanChange: (plan: CommunityPlan) => void;
}

export function CommunityMode({
  profile,
  airQuality,
  language,
  communityPlan,
  onCommunityPlanChange,
}: CommunityModeProps) {
  const copy = getCopy(language);
  const { showToast } = useToast();
  const [audience, setAudience] = useState<CommunityAudience>(communityPlan?.audience ?? 'rwa');
  const [orgName, setOrgName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await generateCommunityPlan(
        audience,
        orgName.trim().slice(0, 100),
        profile,
        airQuality,
        language,
        controller.signal
      );
      onCommunityPlanChange(result);
      showToast(
        language === 'hi' ? 'सामुदायिक योजना अपडेट हो गई' : 'Plan updated',
        'success'
      );
    } catch (err) {
      if (isRequestCancelled(err)) return;
      setError(
        err instanceof Error
          ? err.message
          : language === 'hi'
            ? 'सामुदायिक कार्य योजना तैयार नहीं हो सकी। कृपया फिर से कोशिश करें।'
            : 'Could not generate community action plan. Please try again.'
      );
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleCopyNotice = async () => {
    if (!communityPlan) return;
    const text = communityPlan.shareableNotice;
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
    } else {
      showToast(
        language === 'hi'
          ? 'कॉपी करने में समस्या आई — कृपया नीचे से टेक्स्ट चुनकर कॉपी करें।'
          : 'Clipboard blocked — please select and copy the notice text below.',
        'warning'
      );
    }
  };

  const audienceOptions: {
    id: CommunityAudience;
    label: string;
    icon: typeof Building2;
    gradient: string;
  }[] = [
    { id: 'rwa', label: copy.community.rwa, icon: Building2, gradient: 'from-sky-400 to-indigo-500' },
    { id: 'school', label: copy.community.school, icon: GraduationCap, gradient: 'from-violet-400 to-rose-500' },
    { id: 'neighbourhood', label: copy.community.neighbourhood, icon: Users, gradient: 'from-emerald-400 to-teal-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="no-print flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 text-white shadow-[0_8px_24px_-6px_rgba(52,211,153,0.5)]">
          <Users className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {copy.community.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.community.subtitle}
          </p>
        </div>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="no-print cb-card p-5 sm:p-6 space-y-5"
      >
        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {copy.community.audienceLabel}
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {audienceOptions.map((opt) => {
              const Icon = opt.icon;
              const active = audience === opt.id;
              return (
                <motion.button
                  key={opt.id}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => setAudience(opt.id)}
                  className={`min-h-[60px] px-4 py-3 cb-radius-sm text-left flex items-center justify-between gap-3 transition-all ${
                    active
                      ? 'bg-emerald-500/14 dark:bg-emerald-400/14 ring-2 ring-emerald-400 shadow-[0_0_24px_-8px_rgba(52,211,153,0.5)] text-slate-900 dark:text-white'
                      : 'cb-card-sub text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${opt.gradient} text-white shadow-sm`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs sm:text-sm font-bold truncate">{opt.label}</span>
                  </span>
                  {active && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-col sm:flex-row gap-3">
          <label htmlFor="community-org-name" className="sr-only">
            {copy.community.orgPlaceholder}
          </label>
          <input
            id="community-org-name"
            type="text"
            maxLength={100}
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder={copy.community.orgPlaceholder}
            className="flex-1 min-h-[48px] px-4 rounded-2xl bg-white/80 dark:bg-white/5 border border-slate-300/80 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
          />
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={loading}
            className="min-h-[48px] px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_-6px_rgba(52,211,153,0.5)] whitespace-nowrap shrink-0"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{loading ? copy.community.generating : copy.community.generateBtn}</span>
          </motion.button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-500/12 border border-rose-500/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => handleGenerate()}
              className="min-h-[40px] px-3.5 rounded-xl bg-rose-600 text-white hover:bg-rose-500 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.controls.retry}</span>
            </button>
          </div>
        )}
      </form>

      {/* Shimmer Loading Skeleton */}
      {loading && (
        <div className="cb-card p-6 space-y-4">
          <div className="cb-shimmer h-7 w-2/3 rounded-xl" />
          <div className="cb-shimmer h-4 w-1/2 rounded-lg" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="cb-shimmer h-32 rounded-2xl" />
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && !communityPlan && (
        <div className="cb-card p-8 sm:p-10 flex flex-col items-center text-center space-y-3.5">
          <EmptyStateIllustration kind="community-empty" className="w-40 h-28" />
          <div className="space-y-1.5 max-w-lg">
            <p className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {language === 'hi'
                ? 'साझा करने योग्य एक-पृष्ठ कार्य योजना तैयार करें'
                : 'Ready to build a one-page neighbourhood smog plan'}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {language === 'hi'
                ? 'इसमें साझा प्यूरीफायर कमरा, कारपूल, कचरा न जलाने की शपथ, मास्क वितरण और धूल नियंत्रण शामिल होगा।'
                : 'Includes a shared clean-air room, carpool & zero-idling gates, no-burning pledge, N95 mask drive for outdoor staff, and local dust control.'}
            </p>
          </div>
        </div>
      )}

      {/* Generated One-Page Shareable Community Action Plan */}
      {!loading && communityPlan && (
        <motion.article
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="print-surface cb-card-hero p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b cb-divider">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {communityPlan.locationName} · {communityPlan.currentAqiNote}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {communityPlan.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{communityPlan.subtitle}</p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handleCopyNotice}
                className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:brightness-110 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shadow-sm"
              >
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copied ? copy.controls.copied : copy.community.copyNotice}</span>
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => window.print()}
                className="cb-glass min-h-[44px] px-4 rounded-xl text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-white/10 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>{copy.community.printSheet}</span>
              </motion.button>
            </div>
          </div>

          {/* 5 Action Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(communityPlan.pillars ?? []).map((pillar, idx) => (
              <div
                key={`${pillar.title}-${idx}`}
                className="cb-card-sub p-4 sm:p-5 space-y-2 transition-transform hover:-translate-y-0.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    <span className="font-mono-tabular text-emerald-600 dark:text-emerald-300 mr-1.5">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    {pillar.title}
                  </h3>
                  <span className="rounded-full bg-slate-900/5 dark:bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    {pillar.budgetLevel}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {pillar.leadAction}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {pillar.howToStart}
                </p>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 pt-1">
                  {pillar.estimatedImpact}
                </p>
              </div>
            ))}
          </div>

          {/* 7-Day Rollout */}
          {communityPlan.sevenDayRollout && communityPlan.sevenDayRollout.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                {copy.community.rolloutTitle}
              </h3>
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                {communityPlan.sevenDayRollout.map((stepText, idx) => (
                  <li key={`rollout-${idx}-${stepText.slice(0, 16)}`} className="flex items-start gap-3">
                    <span className="font-mono-tabular text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/25 rounded-lg px-2 py-0.5 mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-relaxed">{stepText}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Shareable WhatsApp / Noticeboard Blurb */}
          <div className="cb-radius-sm bg-emerald-500/10 dark:bg-emerald-400/10 border border-emerald-500/25 p-4 sm:p-5 space-y-2">
            <h3 className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {copy.community.noticeTitle}
            </h3>
            <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
              {communityPlan.shareableNotice}
            </p>
          </div>

          {/* Printable Safety & Estimates Disclaimer inside one-pager */}
          <p className="pt-3 border-t cb-divider text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.disclaimer}
          </p>
        </motion.article>
      )}

      {/* Always-visible Community Disclaimer */}
      <div className="no-print cb-card-sub px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5 leading-relaxed">
        <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{copy.disclaimer}</p>
      </div>
    </div>
  );
}
