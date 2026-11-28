import { useEffect, useMemo, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  Clock,
  Leaf,
  MapPin,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  Wind,
} from 'lucide-react';
import type { AirQualityData, Language, LocationProfile } from '../types';
import {
  DEFAULT_LOCATION,
  findBestAndWorstWindows,
  getAqiSeverity,
} from '../utils/airQuality';
import { fetchLiveAirQuality, reverseLookupCity } from '../services/api';
import { getCopy } from '../utils/i18n';
import { AnimatedNumber, CleanBreathLogoMark } from './VisualPrimitives';

interface LandingScreenProps {
  language: Language;
  darkMode: boolean;
  onLanguageChange: (lang: Language) => void;
  onToggleDarkMode: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  onStart: (detectedLocation?: LocationProfile) => void;
}

interface FloatingParticle {
  id: number;
  left: string;
  top: string;
  size: number;
  duration: number;
  delay: number;
  dx: number;
  opacity: number;
  isCleanSide: boolean;
}

export function LandingScreen({
  language,
  darkMode,
  onLanguageChange,
  onToggleDarkMode,
  onStart,
}: LandingScreenProps) {
  const copy = getCopy(language);
  const prefersReduced = useReducedMotion();
  const [isCompactScreen, setIsCompactScreen] = useState(false);

  const [detectedLocation, setDetectedLocation] = useState<LocationProfile>(DEFAULT_LOCATION);
  const [liveAqi, setLiveAqi] = useState<AirQualityData | null>(null);
  const [loadingTicker, setLoadingTicker] = useState(true);
  const [isFallbackCity, setIsFallbackCity] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsCompactScreen(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Mouse-move spring parallax coordinates (-1 .. 1)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 90, damping: 22, mass: 0.8 });
  const smoothY = useSpring(mouseY, { stiffness: 90, damping: 22, mass: 0.8 });

  // Multi-depth parallax planes
  const bgShiftX = useTransform(smoothX, [-1, 1], [-18, 18]);
  const bgShiftY = useTransform(smoothY, [-1, 1], [-14, 14]);

  const particleShiftX = useTransform(smoothX, [-1, 1], [24, -24]);
  const particleShiftY = useTransform(smoothY, [-1, 1], [18, -18]);

  const chip1X = useTransform(smoothX, [-1, 1], [-16, 16]);
  const chip1Y = useTransform(smoothY, [-1, 1], [-12, 12]);

  const chip2X = useTransform(smoothX, [-1, 1], [18, -18]);
  const chip2Y = useTransform(smoothY, [-1, 1], [-14, 14]);

  const chip3X = useTransform(smoothX, [-1, 1], [-14, 14]);
  const chip3Y = useTransform(smoothY, [-1, 1], [16, -16]);

  const tickerShiftX = useTransform(smoothX, [-1, 1], [-8, 8]);
  const tickerShiftY = useTransform(smoothY, [-1, 1], [-6, 6]);

  // Deterministic atmospheric particles (throttled on phones, off for reduced motion)
  const particles = useMemo<FloatingParticle[]>(() => {
    if (prefersReduced) return [];
    const count = isCompactScreen ? 10 : 24;
    return Array.from({ length: count }, (_, i) => {
      const seed = (i + 1) * 9301 + 49297;
      const r1 = (seed % 997) / 997;
      const r2 = ((seed * 3) % 991) / 991;
      const r3 = ((seed * 7) % 983) / 983;
      const leftPct = 4 + r1 * 92;
      const topPct = 6 + r2 * 88;
      return {
        id: i,
        left: `${leftPct.toFixed(1)}%`,
        top: `${topPct.toFixed(1)}%`,
        size: 2.5 + (i % 4) * 1.4,
        duration: 14 + (i % 7) * 2.4,
        delay: -((i * 1.4) % 14),
        dx: Math.round((r3 - 0.5) * 48),
        opacity: 0.22 + (i % 3) * 0.1,
        isCleanSide: leftPct + (100 - topPct) > 105,
      };
    });
  }, [prefersReduced, isCompactScreen]);

  // Detect user's city once on mount and fetch live Open-Meteo AQI for the ticker
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const loadAqiForLocation = async (loc: LocationProfile, fallback: boolean) => {
      if (cancelled) return;
      setDetectedLocation(loc);
      setIsFallbackCity(fallback);
      try {
        const data = await fetchLiveAirQuality(
          loc.latitude,
          loc.longitude,
          'en',
          controller.signal
        );
        if (!cancelled) {
          setLiveAqi(data);
        }
      } catch {
        // Keep ticker graceful even if offline
      } finally {
        if (!cancelled) {
          setLoadingTicker(false);
        }
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      let settled = false;
      const fallbackTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          loadAqiForLocation(DEFAULT_LOCATION, true);
        }
      }, 2800);

      try {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            if (settled) return;
            settled = true;
            clearTimeout(fallbackTimer);
            try {
              const loc = await reverseLookupCity(
                pos.coords.latitude,
                pos.coords.longitude,
                controller.signal
              );
              await loadAqiForLocation(loc, false);
            } catch {
              await loadAqiForLocation(DEFAULT_LOCATION, true);
            }
          },
          () => {
            if (settled) return;
            settled = true;
            clearTimeout(fallbackTimer);
            loadAqiForLocation(DEFAULT_LOCATION, true);
          },
          { enableHighAccuracy: false, timeout: 2600, maximumAge: 300000 }
        );
      } catch {
        clearTimeout(fallbackTimer);
        loadAqiForLocation(DEFAULT_LOCATION, true);
      }
    } else {
      loadAqiForLocation(DEFAULT_LOCATION, true);
    }

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const severity = getAqiSeverity(liveAqi?.usAqi ?? 185);
  const windows = useMemo(
    () => (liveAqi ? findBestAndWorstWindows(liveAqi.hourly) : null),
    [liveAqi]
  );

  const featureChips = [
    {
      id: 'routines',
      title: language === 'hi' ? 'व्यक्तिगत दिनचर्या' : 'Personalised routines',
      detail: language === 'hi' ? 'बाहर जाने के सबसे सुरक्षित घंटे' : 'Safest outdoor windows',
      Icon: Clock,
      gradient: 'from-sky-400 to-indigo-500',
      glow: 'rgba(56, 189, 248, 0.35)',
      x: chip1X,
      y: chip1Y,
      floatDuration: 6.4,
      floatDelay: 0,
      desktopPos: 'lg:top-[44%] lg:left-[0%] xl:left-[2%]',
    },
    {
      id: 'indoor',
      title: language === 'hi' ? 'इनडोर एयर हैक्स' : 'Indoor air hacks',
      detail: language === 'hi' ? 'मुफ़्त से लेकर HEPA टिप्स तक' : 'Free to purifier-ready tips',
      Icon: ShieldCheck,
      gradient: 'from-emerald-400 to-teal-500',
      glow: 'rgba(52, 211, 153, 0.35)',
      x: chip2X,
      y: chip2Y,
      floatDuration: 7.2,
      floatDelay: 0.6,
      desktopPos: 'lg:top-[22%] lg:right-[0%] xl:right-[2%]',
    },
    {
      id: 'impact',
      title: language === 'hi' ? 'वास्तविक प्रभाव' : 'Real impact',
      detail: language === 'hi' ? 'PM2.5 और CO₂ में कमी ट्रैक करें' : 'Track PM2.5 & CO₂ avoided',
      Icon: Leaf,
      gradient: 'from-violet-400 to-emerald-400',
      glow: 'rgba(167, 139, 250, 0.35)',
      x: chip3X,
      y: chip3Y,
      floatDuration: 6.8,
      floatDelay: 1.1,
      desktopPos: 'lg:bottom-[8%] lg:right-[6%] xl:right-[10%]',
    },
  ];

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative min-h-screen flex flex-col justify-between overflow-hidden text-slate-900 dark:text-slate-100 select-none sm:select-auto"
    >
      {/* Full-Screen Animated Smog-to-Clean-Air Gradient Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Base smog-to-clean-air diagonal sweep */}
        <div
          className="absolute inset-0 transition-colors duration-700"
          style={{
            background: darkMode
              ? 'linear-gradient(128deg, #1F1215 0%, #1C1926 24%, #0B1220 52%, #08232B 78%, #072A28 100%)'
              : 'linear-gradient(128deg, #FCE7D9 0%, #F7EFE5 28%, #F6F8F7 54%, #E3F6F1 80%, #D9F2FB 100%)',
          }}
        />

        {/* Animated parallax atmospheric layers: warm winter smog clearing into luminous clean air */}
        <motion.div
          style={prefersReduced ? undefined : { x: bgShiftX, y: bgShiftY }}
          className="absolute -inset-12"
        >
          {/* Smog haze bank (bottom-left) */}
          <div
            className="cb-orb-1 absolute -bottom-[18%] -left-[12%] h-[72vh] w-[72vw] rounded-full blur-[120px]"
            style={{
              background: darkMode
                ? 'radial-gradient(circle, rgba(251,146,60,0.32) 0%, rgba(251,113,133,0.22) 45%, rgba(167,139,250,0.08) 75%, transparent 100%)'
                : 'radial-gradient(circle, rgba(251,146,60,0.34) 0%, rgba(251,113,133,0.2) 48%, transparent 100%)',
            }}
          />

          {/* Clean-air emerald & sky horizon (top-right) */}
          <div
            className="cb-orb-2 absolute -top-[18%] -right-[10%] h-[76vh] w-[74vw] rounded-full blur-[125px]"
            style={{
              background: darkMode
                ? 'radial-gradient(circle, rgba(52,211,153,0.34) 0%, rgba(56,189,248,0.26) 46%, rgba(11,18,32,0) 78%)'
                : 'radial-gradient(circle, rgba(52,211,153,0.32) 0%, rgba(56,189,248,0.26) 48%, transparent 80%)',
            }}
          />

          {/* Transitional clearing veil sweeping across center */}
          <div
            className="cb-smog-clear absolute top-[18%] left-[18%] h-[58vh] w-[62vw] rounded-full blur-[130px]"
            style={{
              background: darkMode
                ? 'radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(167,139,250,0.14) 50%, transparent 80%)'
                : 'radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(52,211,153,0.12) 55%, transparent 80%)',
            }}
          />
        </motion.div>

        {/* Parallax Floating Air Particles */}
        <motion.div
          style={prefersReduced ? undefined : { x: particleShiftX, y: particleShiftY }}
          className="absolute inset-0"
        >
          {particles.map((p) => (
            <span
              key={p.id}
              className="cb-particle absolute rounded-full"
              style={
                {
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.isCleanSide
                    ? darkMode
                      ? 'rgba(110, 231, 183, 0.7)'
                      : 'rgba(16, 185, 129, 0.45)'
                    : darkMode
                      ? 'rgba(251, 191, 36, 0.55)'
                      : 'rgba(217, 119, 6, 0.35)',
                  '--p-dur': `${p.duration}s`,
                  '--p-delay': `${p.delay}s`,
                  '--p-dx': `${p.dx}px`,
                  '--p-opacity': p.opacity,
                } as React.CSSProperties
              }
            />
          ))}
        </motion.div>

        {/* Subtle Atmospheric Noise Texture */}
        <div className="cb-noise-overlay absolute inset-0 opacity-[0.045] dark:opacity-[0.06]" />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-20 w-full max-w-[1280px] mx-auto px-4 sm:px-8 pt-5 sm:pt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-[0_8px_24px_-6px_rgba(52,211,153,0.55)]">
            <CleanBreathLogoMark className="h-5 w-5" />
          </div>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            CleanBreath
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={copy.a11y.languageSwitcher}
            className="cb-glass inline-flex rounded-full p-0.5"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              aria-pressed={language === 'en'}
              className={`min-h-[40px] min-w-[40px] px-3 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                language === 'en'
                  ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              aria-pressed={language === 'hi'}
              className={`min-h-[40px] min-w-[40px] px-3 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                language === 'hi'
                  ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              हिं
            </button>
          </div>

          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={(e) => onToggleDarkMode(e)}
            aria-pressed={darkMode}
            aria-label={darkMode ? copy.a11y.switchToLight : copy.a11y.switchToDark}
            className="cb-glass min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-700 dark:text-amber-300 hover:bg-white/80 dark:hover:bg-white/15 transition-colors"
          >
            {darkMode ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </motion.button>
        </div>
      </header>

      {/* Main Cinematic Centerpiece + Parallax Floating Feature Chips */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-12">
        <div className="relative w-full flex flex-col items-center justify-center lg:min-h-[540px]">
          {/* Desktop Floating Parallax Glass Feature Chips */}
          <div className="hidden lg:block pointer-events-none absolute inset-0">
            {featureChips.map((chip) => {
              const Icon = chip.Icon;
              return (
                <motion.div
                  key={chip.id}
                  data-parallax-chip={chip.id}
                  style={prefersReduced ? undefined : { x: chip.x, y: chip.y }}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.65, delay: 0.25 + chip.floatDelay * 0.2 }}
                  className={`pointer-events-auto absolute ${chip.desktopPos}`}
                >
                  <motion.div
                    animate={
                      prefersReduced
                        ? undefined
                        : { y: [0, -8, 0] }
                    }
                    transition={{
                      duration: chip.floatDuration,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: chip.floatDelay,
                    }}
                    className="cb-glass-strong cb-radius-sm px-4 py-3 flex items-center gap-3 max-w-[260px] transition-transform duration-300 hover:scale-[1.03]"
                    style={{
                      boxShadow: `var(--cb-shadow-float), 0 0 32px -12px ${chip.glow}`,
                    }}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${chip.gradient} text-white shadow-sm`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 text-left">
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white leading-tight whitespace-nowrap">
                        {chip.title}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        {chip.detail}
                      </p>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })}
          </div>

          {/* Center Hero Focal Column */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-3xl mx-auto space-y-6 sm:space-y-7">
            {/* Live AQI Ticker for Detected City */}
            <motion.div
              data-testid="landing-aqi-ticker"
              style={prefersReduced ? undefined : { x: tickerShiftX, y: tickerShiftY }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="cb-glass-strong rounded-2xl sm:rounded-full px-4 py-2.5 sm:px-5 sm:py-2.5 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs sm:text-sm"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                <Radio className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                <span>{language === 'hi' ? 'लाइव AQI' : 'Live AQI'}</span>
              </span>

              <span aria-hidden="true" className="text-slate-400/70">
                ·
              </span>

              <span className="inline-flex items-center gap-1 font-display font-bold text-slate-900 dark:text-white whitespace-nowrap">
                <MapPin className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>{detectedLocation.name}</span>
                {isFallbackCity && (
                  <span className="font-sans font-normal text-[11px] text-slate-500 dark:text-slate-400">
                    ({language === 'hi' ? 'डिफ़ॉल्ट' : 'default'})
                  </span>
                )}
              </span>

              <span aria-hidden="true" className="hidden sm:inline text-slate-400/70">
                ·
              </span>

              {loadingTicker ? (
                <span className="cb-shimmer inline-block h-4 w-28 rounded-full align-middle" />
              ) : liveAqi ? (
                <span className="inline-flex items-center gap-2 font-mono-tabular whitespace-nowrap">
                  <span
                    className={`font-display font-bold text-sm sm:text-base ${severity.textClass}`}
                  >
                    <AnimatedNumber value={liveAqi.usAqi} startFromZero duration={1.0} />
                  </span>
                  <span className="font-sans font-semibold text-slate-800 dark:text-slate-200">
                    {language === 'hi' ? severity.labelHi : severity.labelEn}
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline text-slate-400/70">
                    ·
                  </span>
                  <span className="hidden sm:inline text-slate-600 dark:text-slate-300">
                    PM2.5 {Math.round(liveAqi.pm25)} µg/m³
                  </span>
                  {windows?.bestWindow && (
                    <>
                      <span aria-hidden="true" className="hidden md:inline text-slate-400/70">
                        ·
                      </span>
                      <span className="hidden md:inline text-emerald-700 dark:text-emerald-300 font-sans font-medium">
                        {language === 'hi' ? 'बेहतर समय' : 'Best window'} {windows.bestWindow}
                      </span>
                    </>
                  )}
                </span>
              ) : (
                <span className="text-slate-600 dark:text-slate-300">
                  {language === 'hi' ? 'मैन्युअल AQI उपलब्ध' : 'Live & manual AQI ready'}
                </span>
              )}
            </motion.div>

            {/* Cinematic Gradient Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="font-display font-bold tracking-tight leading-[1.04] text-[2.6rem] sm:text-6xl lg:text-[4.5rem] text-balance"
            >
              {language === 'hi' ? (
                <span className="bg-gradient-to-r from-amber-600 via-slate-900 to-emerald-600 dark:from-amber-200 dark:via-white dark:to-emerald-300 bg-clip-text text-transparent">
                  इस सर्दी समझदारी से सांस लें।
                </span>
              ) : (
                <>
                  <span className="bg-gradient-to-r from-amber-600 via-slate-900 to-sky-700 dark:from-amber-200 dark:via-white dark:to-sky-200 bg-clip-text text-transparent">
                    Breathe smarter{' '}
                  </span>
                  <span className="bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-600 dark:from-emerald-300 dark:via-teal-200 dark:to-sky-300 bg-clip-text text-transparent">
                    this winter.
                  </span>
                </>
              )}
            </motion.h1>

            {/* Clean One-Line Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="text-sm sm:text-lg text-slate-700 dark:text-slate-300 max-w-xl leading-relaxed"
            >
              {language === 'hi'
                ? 'आपके शहर के लाइव AQI पर आधारित पारिवारिक सुरक्षा योजना और कम-लागत स्वच्छ हवा के उपाय।'
                : 'Turn live smog readings into a calm, personalised daily air plan for your family.'}
            </motion.p>

            {/* Glowing "Get my plan" CTA with Subtle Pulse */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="pt-2 flex flex-col items-center gap-3"
            >
              <div className="relative inline-flex items-center justify-center">
                {/* Ambient pulsing glow ring */}
                <span
                  aria-hidden="true"
                  className="cb-cta-pulse pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 blur-lg"
                />
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onStart(isFallbackCity ? undefined : detectedLocation)}
                  className="relative min-h-[54px] px-8 sm:px-10 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 hover:from-emerald-400 hover:via-teal-400 hover:to-sky-400 text-white font-display text-base sm:text-lg font-bold tracking-tight inline-flex items-center gap-2.5 shadow-[0_14px_38px_-8px_rgba(52,211,153,0.65)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{language === 'hi' ? 'मेरी योजना बनाएं' : 'Get my plan'}</span>
                  <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </motion.button>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
                <Wind className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>
                  {language === 'hi'
                    ? '60 सेकंड में तैयार · कोई साइन-अप नहीं · WHO और CPCB दिशानिर्देशों पर आधारित'
                    : 'Ready in 60 seconds · No sign-up · Powered by Open-Meteo & WHO/CPCB guidelines'}
                </span>
              </p>
            </motion.div>
          </div>

          {/* Mobile & Tablet Floating Feature Chips Grid (below lg) */}
          <div className="lg:hidden mt-8 w-full max-w-2xl grid grid-cols-1 sm:grid-cols-3 gap-3">
            {featureChips.map((chip, idx) => {
              const Icon = chip.Icon;
              return (
                <motion.div
                  key={chip.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.3 + idx * 0.08 }}
                  className="cb-glass-strong cb-radius-sm px-4 py-3 flex items-center gap-3 text-left"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${chip.gradient} text-white shadow-sm`}
                  >
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white leading-tight">
                      {chip.title}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                      {chip.detail}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-8 pb-5 pt-2 text-center text-xs text-slate-600 dark:text-slate-400">
        {language === 'hi'
          ? 'CleanBreath केवल शैक्षिक वायु-गुणवत्ता मार्गदर्शन प्रदान करता है — यह चिकित्सा सलाह नहीं है।'
          : 'CleanBreath provides educational air-quality guidance — not medical advice or diagnosis.'}
      </footer>
    </div>
  );
}
