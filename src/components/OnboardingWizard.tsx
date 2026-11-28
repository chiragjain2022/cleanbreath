import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AirVent,
  ArrowLeft,
  ArrowRight,
  Baby,
  Bike,
  Building2,
  Car,
  Check,
  Compass,
  Flame,
  Footprints,
  HeartPulse,
  Home,
  Laptop,
  Loader2,
  MapPin,
  Minus,
  PawPrint,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Thermometer,
  TrainFront,
  Trees,
  User,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  CommuteMode,
  CookingFuel,
  HeatingMethod,
  HomeType,
  Language,
  LocationProfile,
  UserProfile,
} from '../types';
import { DEFAULT_LOCATION, PRESET_CITIES } from '../utils/airQuality';
import { isRequestCancelled, reverseLookupCity, searchCities } from '../services/api';
import { STORAGE_KEYS } from '../utils/cache';
import { getCopy } from '../utils/i18n';
import { AtmosphereBackground } from './AtmosphereBackground';
import { CleanBreathLogoMark, PlanGeneratingState } from './VisualPrimitives';

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onComplete: (profile: UserProfile) => void;
  onCancel?: () => void;
}

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6;
const TOTAL_STEPS = 6;

const COMMUTE_META: Record<
  CommuteMode,
  { Icon: typeof Car; descEn: string; descHi: string; gradient: string }
> = {
  car: {
    Icon: Car,
    descEn: 'Closed cabin with recirculation',
    descHi: 'बंद केबिन और रीसर्कुलेशन',
    gradient: 'from-sky-400 to-indigo-500',
  },
  two_wheeler: {
    Icon: Bike,
    descEn: 'Direct roadside PM2.5 exposure',
    descHi: 'सड़क के धुएं के सीधे संपर्क में',
    gradient: 'from-amber-400 to-rose-500',
  },
  metro_bus: {
    Icon: TrainFront,
    descEn: 'Lower emissions, station waits',
    descHi: 'कम उत्सर्जन, स्टेशन पर प्रतीक्षा',
    gradient: 'from-emerald-400 to-teal-500',
  },
  walk_cycle: {
    Icon: Footprints,
    descEn: 'Zero emissions, needs mask on smog days',
    descHi: 'शून्य उत्सर्जन, स्मॉग में मास्क ज़रूरी',
    gradient: 'from-emerald-400 to-sky-500',
  },
  wfh: {
    Icon: Laptop,
    descEn: 'Mostly indoors, focus on room air',
    descHi: 'अधिकतर घर के अंदर, कमरे की हवा मुख्य',
    gradient: 'from-violet-400 to-sky-500',
  },
};

const COOKING_ICONS: Record<CookingFuel, typeof Flame> = {
  lpg_png: Flame,
  induction: Zap,
  wood_biomass: Trees,
};

const HEATING_ICONS: Record<HeatingMethod, typeof Thermometer> = {
  none: Wind,
  electric_oil: Zap,
  ac_heat: AirVent,
  gas_kerosene: Flame,
  wood_coal: Trees,
};

const HOME_ICONS: Record<HomeType, typeof Building2> = {
  apartment: Building2,
  independent_house: Home,
  poorly_sealed: Wind,
};

export function OnboardingWizard({
  initialProfile,
  language,
  onLanguageChange,
  onComplete,
  onCancel,
}: OnboardingWizardProps) {
  const copy = getCopy(language);

  const readDraft = (): { step: WizardStep; profile: UserProfile } | null => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEYS.onboardingDraft);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { step?: number; profile?: UserProfile };
      if (
        parsed &&
        parsed.profile &&
        parsed.profile.location &&
        parsed.profile.household &&
        parsed.profile.lifestyle &&
        typeof parsed.step === 'number' &&
        parsed.step >= 1 &&
        parsed.step <= TOTAL_STEPS
      ) {
        return { step: parsed.step as WizardStep, profile: parsed.profile };
      }
      return null;
    } catch {
      return null;
    }
  };

  const initialDraft = !onCancel ? readDraft() : null;

  const [step, setStep] = useState<WizardStep>(() => initialDraft?.step ?? 1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [generatingHandoff, setGeneratingHandoff] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(() => initialDraft?.profile ?? initialProfile);
  const [stepValidationError, setStepValidationError] = useState<string | null>(null);
  const handoffTimerRef = useRef<number | null>(null);

  // Step 1 location state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationProfile[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const totalHouseholdMembers =
    profile.household.adults +
    profile.household.infantsToddlers +
    profile.household.children +
    profile.household.teens +
    profile.household.elderly;

  // Save in-progress wizard state so refreshing mid-flow preserves selections
  useEffect(() => {
    if (typeof window === 'undefined' || generatingHandoff) return;
    try {
      window.sessionStorage.setItem(
        STORAGE_KEYS.onboardingDraft,
        JSON.stringify({ step, profile })
      );
    } catch {
      // Ignore storage errors
    }
  }, [step, profile, generatingHandoff]);

  useEffect(() => {
    return () => {
      if (handoffTimerRef.current !== null) {
        window.clearTimeout(handoffTimerRef.current);
      }
    };
  }, []);

  const handleSearchQueryChange = (nextQuery: string) => {
    setSearchQuery(nextQuery);
    if (nextQuery.trim().length < 2) {
      setSearchResults([]);
      setHasSearched(false);
      setIsSearching(false);
    }
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchCities(trimmed, language, controller.signal);
        if (!cancelled) {
          setSearchResults(results);
          setHasSearched(true);
        }
      } catch (err) {
        if (cancelled || isRequestCancelled(err)) return;
        const q = trimmed.toLowerCase();
        setSearchResults(
          PRESET_CITIES.filter(
            (c) =>
              c.name.toLowerCase().includes(q) ||
              (c.region ?? '').toLowerCase().includes(q)
          )
        );
        setHasSearched(true);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchQuery, language]);

  const clearDraft = () => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.removeItem(STORAGE_KEYS.onboardingDraft);
    } catch {
      // Ignore storage errors
    }
  };

  const handleUseMyLocation = () => {
    setLocationNote(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setProfile((prev) => ({ ...prev, location: DEFAULT_LOCATION }));
      setLocationNote(copy.onboarding.locationDeniedNote);
      return;
    }

    setIsLocating(true);
    try {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const loc = await reverseLookupCity(pos.coords.latitude, pos.coords.longitude);
            setProfile((prev) => ({ ...prev, location: loc }));
            setSearchQuery('');
            setSearchResults([]);
            setHasSearched(false);
            setLocationNote(null);
          } catch {
            setProfile((prev) => ({ ...prev, location: DEFAULT_LOCATION }));
            setLocationNote(copy.onboarding.locationDeniedNote);
          } finally {
            setIsLocating(false);
          }
        },
        (error) => {
          setProfile((prev) => ({ ...prev, location: DEFAULT_LOCATION }));
          if (error && error.code === 1) {
            setLocationNote(copy.onboarding.locationDeniedNote);
          } else {
            setLocationNote(
              language === 'hi'
                ? 'आपका स्थान पता लगाने में समय लगा, इसलिए दिल्ली NCR चुना गया है। आप नीचे किसी भी शहर को खोज सकते हैं।'
                : 'Could not detect your GPS position right now, so we defaulted to Delhi NCR. You can search or pick any city below.'
            );
          }
          setIsLocating(false);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
      );
    } catch {
      setProfile((prev) => ({ ...prev, location: DEFAULT_LOCATION }));
      setLocationNote(copy.onboarding.locationDeniedNote);
      setIsLocating(false);
    }
  };

  const selectCity = (city: LocationProfile) => {
    setProfile((prev) => ({ ...prev, location: city }));
    setSearchQuery('');
    setSearchResults([]);
    setHasSearched(false);
    setLocationNote(null);
  };

  const updateCount = (
    field: 'adults' | 'infantsToddlers' | 'children' | 'teens' | 'elderly',
    delta: number
  ) => {
    setStepValidationError(null);
    setProfile((prev) => {
      const currentTotal =
        prev.household.adults +
        prev.household.infantsToddlers +
        prev.household.children +
        prev.household.teens +
        prev.household.elderly;
      const candidate = Math.max(0, Math.min(12, prev.household[field] + delta));
      const nextTotal = currentTotal - prev.household[field] + candidate;
      if (nextTotal < 1) {
        setStepValidationError(copy.a11y.householdRequired);
        return prev;
      }
      return {
        ...prev,
        household: {
          ...prev.household,
          [field]: candidate,
        },
      };
    });
  };

  const validateCurrentStep = (): boolean => {
    if (step === 2 && totalHouseholdMembers < 1) {
      setStepValidationError(copy.a11y.householdRequired);
      return false;
    }
    setStepValidationError(null);
    return true;
  };

  const goToStep = (next: WizardStep) => {
    if (next > step && !validateCurrentStep()) return;
    setStepValidationError(null);
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (step < TOTAL_STEPS) {
      goToStep((step + 1) as WizardStep);
    }
  };

  const handleBack = () => {
    setStepValidationError(null);
    if (step > 1) {
      goToStep((step - 1) as WizardStep);
    }
  };

  const handleFinish = () => {
    if (generatingHandoff) return;
    if (totalHouseholdMembers < 1) {
      setStep(2);
      setStepValidationError(copy.a11y.householdRequired);
      return;
    }
    setGeneratingHandoff(true);
    clearDraft();
    handoffTimerRef.current = window.setTimeout(() => {
      onComplete(profile);
    }, 950);
  };

  const handleCancelWizard = () => {
    clearDraft();
    onCancel?.();
  };

  const stepProgress = (step / TOTAL_STEPS) * 100;

  const stepLabels = [
    { num: 1 as const, label: language === 'hi' ? 'स्थान' : 'Location' },
    { num: 2 as const, label: language === 'hi' ? 'परिवार' : 'Family' },
    { num: 3 as const, label: language === 'hi' ? 'स्वास्थ्य' : 'Health' },
    { num: 4 as const, label: language === 'hi' ? 'यात्रा' : 'Commute' },
    { num: 5 as const, label: language === 'hi' ? 'रसोई' : 'Home Air' },
    { num: 6 as const, label: language === 'hi' ? 'घर' : 'Setup' },
  ];

  const slideVariants = {
    enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 32 : -32 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -32 : 32 }),
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between text-slate-900 dark:text-slate-100 overflow-x-clip">
      <AtmosphereBackground aqi={135} />

      {/* Top Sticky Minimal Header */}
      <header className="relative z-20 w-full max-w-[960px] mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-[0_8px_24px_-6px_rgba(52,211,153,0.55)]">
            <CleanBreathLogoMark className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap block">
              {copy.brand}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
              {language === 'hi' ? 'परिवार वायु सुरक्षा सहायक' : 'Air Quality & Health Coach'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={copy.a11y.languageSwitcher}
            className="cb-glass inline-flex rounded-full p-0.5"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              aria-pressed={language === 'en'}
              className={`min-h-[40px] min-w-[40px] px-3 text-xs font-semibold rounded-full transition-all whitespace-nowrap ${
                language === 'en'
                  ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              aria-pressed={language === 'hi'}
              className={`min-h-[40px] min-w-[40px] px-3 text-xs font-semibold rounded-full transition-all whitespace-nowrap ${
                language === 'hi'
                  ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              हिं
            </button>
          </div>
          {onCancel && !generatingHandoff && (
            <button
              type="button"
              onClick={handleCancelWizard}
              className="cb-glass min-h-[44px] px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/10 rounded-full transition-colors"
            >
              {copy.dashboard.cancel}
            </button>
          )}
        </div>
      </header>

      {/* Main Immersive One-Question-Per-Screen Stage */}
      <main className="relative z-10 flex-1 flex flex-col justify-center w-full max-w-[900px] mx-auto px-4 sm:px-6 py-4 sm:py-6">
        {generatingHandoff ? (
          <motion.div
            key="handoff"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            <PlanGeneratingState language={language} locationName={profile.location.name} />
          </motion.div>
        ) : (
          <div className="cb-card-hero p-5 sm:p-8 lg:p-10 space-y-6">
            {/* Top Stepper Progress Bar */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {copy.onboarding.stepOf} {step} / {TOTAL_STEPS}
                </span>
                <div className="hidden sm:flex items-center gap-1.5">
                  {stepLabels.map((item) => {
                    const isActive = step === item.num;
                    const isDone = step > item.num;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        onClick={() => goToStep(item.num)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                          isActive
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/40'
                            : isDone
                              ? 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
                              : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                        }`}
                      >
                        {item.num}. {item.label}
                      </button>
                    );
                  })}
                </div>
                <span className="sm:hidden text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {stepLabels[step - 1].label}
                </span>
              </div>

              <div
                className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden"
                role="progressbar"
                aria-label={`${copy.onboarding.stepOf} ${step} / ${TOTAL_STEPS}`}
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={TOTAL_STEPS}
              >
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-violet-400"
                  initial={false}
                  animate={{ width: `${stepProgress}%` }}
                  transition={{ type: 'spring', stiffness: 180, damping: 26 }}
                />
              </div>
            </div>

            {/* Question Slide Area */}
            <AnimatePresence mode="wait" custom={direction}>
              {/* STEP 1: LOCATION */}
              {step === 1 && (
                <motion.div
                  key="step1"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {copy.onboarding.step1Title}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {copy.onboarding.step1Desc}
                    </p>
                  </div>

                  {/* Selected Location Spotlight Card */}
                  <div className="cb-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-emerald-500/30 dark:border-emerald-400/25">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 text-white shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]">
                        <MapPin className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          {language === 'hi' ? 'चुना गया स्थान' : 'Selected area'}
                        </p>
                        <p className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                          {profile.location.name}
                          {profile.location.region ? `, ${profile.location.region}` : ''}
                        </p>
                        <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                          {Math.abs(profile.location.latitude).toFixed(3)}°
                          {profile.location.latitude >= 0 ? 'N' : 'S'},{' '}
                          {Math.abs(profile.location.longitude).toFixed(3)}°
                          {profile.location.longitude >= 0 ? 'E' : 'W'}
                        </p>
                      </div>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={handleUseMyLocation}
                      disabled={isLocating}
                      className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_-6px_rgba(52,211,153,0.5)] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {isLocating ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Compass className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {isLocating ? copy.onboarding.locating : copy.onboarding.useMyLocation}
                      </span>
                    </motion.button>
                  </div>

                  {locationNote && (
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-500/12 border border-amber-500/30 rounded-2xl px-4 py-3">
                      {locationNote}
                    </p>
                  )}

                  {/* City Search */}
                  <div className="space-y-2">
                    <label
                      htmlFor="city-search"
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      {language === 'hi' ? 'शहर या इलाका खोजें' : 'Search city or locality'}
                    </label>
                    <div className="relative">
                      <Search
                        className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="city-search"
                        type="text"
                        maxLength={80}
                        value={searchQuery}
                        onChange={(e) => handleSearchQueryChange(e.target.value)}
                        placeholder={copy.onboarding.searchPlaceholder}
                        className="w-full min-h-[50px] pl-11 pr-11 rounded-2xl bg-white/80 dark:bg-white/5 border border-slate-300/80 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 transition-all"
                      />
                      {isSearching && (
                        <Loader2
                          className="h-4 w-4 text-emerald-500 animate-spin absolute right-4 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {searchResults.length > 0 && (
                      <ul
                        role="listbox"
                        aria-label={copy.a11y.citySuggestions}
                        className="cb-glass-strong rounded-2xl divide-y divide-slate-200/70 dark:divide-white/10 overflow-hidden"
                      >
                        {searchResults.map((city) => (
                          <li key={`${city.name}-${city.latitude}-${city.longitude}`}>
                            <button
                              type="button"
                              onClick={() => selectCity(city)}
                              className="w-full min-h-[46px] px-4 py-2.5 text-left hover:bg-emerald-500/10 flex items-center justify-between gap-2 text-sm transition-colors"
                            >
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {city.name}
                                {city.region ? `, ${city.region}` : ''}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {city.country}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    {!isSearching &&
                      hasSearched &&
                      searchQuery.trim().length >= 2 &&
                      searchResults.length === 0 && (
                        <p
                          role="status"
                          className="text-xs font-medium text-slate-600 dark:text-slate-300 cb-card-sub px-4 py-3"
                        >
                          {copy.a11y.noCityMatch}
                        </p>
                      )}
                  </div>

                  {/* Quick City Cards */}
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {copy.onboarding.quickCities}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {PRESET_CITIES.map((city) => {
                        const active = profile.location.name === city.name;
                        return (
                          <motion.button
                            key={city.name}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.97 }}
                            type="button"
                            onClick={() => selectCity(city)}
                            className={`min-h-[60px] px-3.5 py-3 cb-radius-sm text-left transition-all flex flex-col justify-center ${
                              active
                                ? 'bg-emerald-500/15 dark:bg-emerald-400/15 ring-2 ring-emerald-400 shadow-[0_0_24px_-6px_rgba(52,211,153,0.55)] text-emerald-950 dark:text-white'
                                : 'cb-card-sub hover:bg-white/80 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <span className="text-xs sm:text-sm font-bold leading-tight truncate">
                              {city.name}
                            </span>
                            {city.region && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {city.region}
                              </span>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: HOUSEHOLD SIZE */}
              {step === 2 && (
                <motion.div
                  key="step2"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {copy.onboarding.step2Title}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {copy.onboarding.step2Desc}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {(
                      [
                        ['adults', copy.onboarding.adults, User, 'from-sky-400 to-indigo-500'],
                        ['infantsToddlers', copy.onboarding.infantsToddlers, Baby, 'from-rose-400 to-amber-400'],
                        ['children', copy.onboarding.children, Users, 'from-emerald-400 to-sky-400'],
                        ['teens', copy.onboarding.teens, Users, 'from-violet-400 to-sky-500'],
                        ['elderly', copy.onboarding.elderly, HeartPulse, 'from-amber-400 to-rose-500'],
                      ] as const
                    ).map(([field, label, Icon, gradient]) => {
                      const count = profile.household[field];
                      const active = count > 0;
                      const cannotDecrease = count <= 0 || (count === 1 && totalHouseholdMembers <= 1);
                      return (
                        <div
                          key={field}
                          className={`cb-radius-sm p-3.5 sm:p-4 flex items-center justify-between gap-2 sm:gap-3 transition-all ${
                            active
                              ? 'bg-emerald-500/10 dark:bg-emerald-400/12 ring-2 ring-emerald-400/70 shadow-[0_0_24px_-8px_rgba(52,211,153,0.4)]'
                              : 'cb-card-sub'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <span
                              className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-sm`}
                            >
                              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                            </span>
                            <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                              {label}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            <motion.button
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              onClick={() => updateCount(field, -1)}
                              disabled={cannotDecrease}
                              aria-label={`${language === 'hi' ? 'कम करें' : 'Decrease'} ${label}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/80 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-100 hover:bg-white dark:hover:bg-white/20 disabled:opacity-30 transition-colors"
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </motion.button>
                            <span
                              className="w-6 sm:w-7 text-center font-display text-base sm:text-lg font-bold font-mono-tabular text-slate-900 dark:text-white"
                              aria-live="polite"
                            >
                              {count}
                            </span>
                            <motion.button
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              onClick={() => updateCount(field, 1)}
                              disabled={count >= 12}
                              aria-label={`${language === 'hi' ? 'बढ़ाएं' : 'Increase'} ${label}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/80 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-100 hover:bg-white dark:hover:bg-white/20 disabled:opacity-30 transition-colors"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </motion.button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {stepValidationError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-400/35 rounded-2xl px-4 py-3"
                    >
                      {stepValidationError}
                    </p>
                  )}
                </motion.div>
              )}

              {/* STEP 3: HEALTH SENSITIVITIES */}
              {step === 3 && (
                <motion.div
                  key="step3"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {copy.onboarding.sensitivities}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {language === 'hi'
                        ? 'सभी लागू विकल्प चुनें ताकि हम संवेदनशील सदस्यों के लिए अलग और सुरक्षित सुझाव दे सकें।'
                        : 'Select all that apply so we tailor safer thresholds and specific advice for sensitive family members.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {(
                      [
                        {
                          key: 'hasAsthmaOrLungHeart' as const,
                          label: copy.onboarding.asthmaToggle,
                          desc:
                            language === 'hi'
                              ? 'इनहेलर और कम PM2.5 समय-सीमा शामिल'
                              : 'Stricter PM2.5 limits & rescue prep',
                          Icon: HeartPulse,
                          gradient: 'from-rose-500 to-violet-500',
                        },
                        {
                          key: 'hasPregnancy' as const,
                          label: copy.onboarding.pregnancyToggle,
                          desc:
                            language === 'hi'
                              ? 'माँ और शिशु के लिए स्वच्छ इनडोर हवा'
                              : 'Gentle indoor air protection tips',
                          Icon: Baby,
                          gradient: 'from-violet-400 to-sky-500',
                        },
                        {
                          key: 'hasPets' as const,
                          label: copy.onboarding.petsToggle,
                          desc:
                            language === 'hi'
                              ? 'पालतू जानवरों की सैर और पंजे की सफाई'
                              : 'Safer walk windows & paw wipe care',
                          Icon: PawPrint,
                          gradient: 'from-amber-400 to-emerald-500',
                        },
                      ]
                    ).map(({ key, label, desc, Icon, gradient }) => {
                      const active = profile.household[key];
                      return (
                        <motion.button
                          key={key}
                          whileHover={{ y: -3 }}
                          whileTap={{ scale: 0.98 }}
                          type="button"
                          role="switch"
                          aria-checked={active}
                          onClick={() =>
                            setProfile((prev) => ({
                              ...prev,
                              household: { ...prev.household, [key]: !active },
                            }))
                          }
                          className={`min-h-[156px] p-5 cb-radius-sm text-left transition-all flex flex-col justify-between gap-4 ${
                            active
                              ? 'bg-emerald-500/14 dark:bg-emerald-400/14 ring-2 ring-emerald-400 shadow-[0_0_30px_-8px_rgba(52,211,153,0.55)]'
                              : 'cb-card-sub hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span
                              className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-md`}
                            >
                              <Icon className="h-6 w-6" aria-hidden="true" />
                            </span>
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                active
                                  ? 'bg-emerald-500 border-emerald-400 text-white'
                                  : 'border-slate-300 dark:border-white/25'
                              }`}
                            >
                              {active && <Check className="h-4 w-4" aria-hidden="true" />}
                            </span>
                          </div>
                          <div>
                            <p className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug">
                              {label}
                            </p>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {desc}
                            </p>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 4: COMMUTE MODE */}
              {step === 4 && (
                <motion.div
                  key="step4"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {copy.onboarding.commuteLabel}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {language === 'hi'
                        ? 'सफ़र के तरीके से ट्रैफ़िक धुएं के संपर्क और कम उत्सर्जन विकल्प तय होते हैं।'
                        : 'Your daily travel shapes roadside smog exposure and your most practical low-emission swap.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {(Object.keys(copy.options.commute) as CommuteMode[]).map((mode) => {
                      const active = profile.lifestyle.commuteMode === mode;
                      const { Icon, descEn, descHi, gradient } = COMMUTE_META[mode];
                      return (
                        <motion.button
                          key={mode}
                          whileHover={{ y: -3 }}
                          whileTap={{ scale: 0.98 }}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setProfile((prev) => ({
                              ...prev,
                              lifestyle: { ...prev.lifestyle, commuteMode: mode },
                            }))
                          }
                          className={`min-h-[124px] p-4 cb-radius-sm text-left flex flex-col justify-between gap-3 transition-all ${
                            active
                              ? 'bg-emerald-500/14 dark:bg-emerald-400/14 ring-2 ring-emerald-400 shadow-[0_0_28px_-8px_rgba(52,211,153,0.55)]'
                              : 'cb-card-sub hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span
                              className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-sm`}
                            >
                              <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            {active && (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                              {copy.options.commute[mode]}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                              {language === 'hi' ? descHi : descEn}
                            </p>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 5: COOKING & WINTER HEATING */}
              {step === 5 && (
                <motion.div
                  key="step5"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {language === 'hi' ? 'रसोई और सर्दियों में गर्माहट' : 'Cooking & winter heating'}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {language === 'hi'
                        ? 'घर के अंदर का धुआँ PM2.5 और NO₂ को बढ़ा सकता है—हम सुरक्षित वेंटिलेशन सुझाव देंगे।'
                        : 'Indoor cooking and heating can spike PM2.5 and NO₂—we will give you practical low-smoke tips.'}
                    </p>
                  </div>

                  <fieldset className="space-y-3">
                    <legend className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {copy.onboarding.cookingLabel}
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {(Object.keys(copy.options.cooking) as CookingFuel[]).map((fuel) => {
                        const active = profile.lifestyle.cookingFuel === fuel;
                        const Icon = COOKING_ICONS[fuel];
                        return (
                          <motion.button
                            key={fuel}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setProfile((prev) => ({
                                ...prev,
                                lifestyle: { ...prev.lifestyle, cookingFuel: fuel },
                              }))
                            }
                            className={`min-h-[72px] p-4 cb-radius-sm flex items-center justify-between gap-3 text-left transition-all ${
                              active
                                ? 'bg-emerald-500/14 dark:bg-emerald-400/14 ring-2 ring-emerald-400 shadow-[0_0_24px_-8px_rgba(52,211,153,0.5)]'
                                : 'cb-card-sub hover:bg-white/80 dark:hover:bg-white/10'
                            }`}
                          >
                            <span className="flex items-center gap-3 min-w-0">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-sm">
                                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                              </span>
                              <span className="text-sm font-bold text-slate-900 dark:text-white">
                                {copy.options.cooking[fuel]}
                              </span>
                            </span>
                            {active && (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <fieldset className="space-y-3">
                    <legend className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {copy.onboarding.heatingLabel}
                    </legend>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {(Object.keys(copy.options.heating) as HeatingMethod[]).map((method) => {
                        const active = profile.lifestyle.heatingMethod === method;
                        const Icon = HEATING_ICONS[method];
                        return (
                          <motion.button
                            key={method}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setProfile((prev) => ({
                                ...prev,
                                lifestyle: { ...prev.lifestyle, heatingMethod: method },
                              }))
                            }
                            className={`min-h-[88px] p-3.5 cb-radius-sm text-left flex flex-col justify-between gap-2 transition-all ${
                              active
                                ? 'bg-emerald-500/14 dark:bg-emerald-400/14 ring-2 ring-emerald-400 shadow-[0_0_24px_-8px_rgba(52,211,153,0.5)]'
                                : 'cb-card-sub hover:bg-white/80 dark:hover:bg-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <Icon
                                className={`h-4.5 w-4.5 ${
                                  active
                                    ? 'text-emerald-600 dark:text-emerald-300'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                                aria-hidden="true"
                              />
                              {active && (
                                <Check
                                  className="h-4 w-4 text-emerald-500 dark:text-emerald-300"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                              {copy.options.heating[method]}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </fieldset>
                </motion.div>
              )}

              {/* STEP 6: HOME TYPE & PURIFIER */}
              {step === 6 && (
                <motion.div
                  key="step6"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {language === 'hi' ? 'आपके घर की बनावट' : 'Your home & air purifier'}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {language === 'hi'
                        ? 'आखिरी कदम! हम आपके बजट के हिसाब से मुफ्त, ₹500 से कम और प्यूरीफायर सुझाव तैयार करेंगे।'
                        : 'Last step! We will match free sealing hacks, under-₹500 upgrades, or purifier routines to your home.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <fieldset className="space-y-3">
                      <legend className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {copy.onboarding.homeTypeLabel}
                      </legend>
                      <div className="grid grid-cols-1 gap-2.5">
                        {(Object.keys(copy.options.homeType) as HomeType[]).map((homeType) => {
                          const active = profile.lifestyle.homeType === homeType;
                          const Icon = HOME_ICONS[homeType];
                          return (
                            <motion.button
                              key={homeType}
                              whileHover={{ y: -2 }}
                              whileTap={{ scale: 0.98 }}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                setProfile((prev) => ({
                                  ...prev,
                                  lifestyle: { ...prev.lifestyle, homeType },
                                }))
                              }
                              className={`min-h-[64px] px-4 py-3.5 cb-radius-sm text-left flex items-center justify-between gap-3 transition-all ${
                                active
                                  ? 'bg-emerald-500/14 dark:bg-emerald-400/14 ring-2 ring-emerald-400 shadow-[0_0_24px_-8px_rgba(52,211,153,0.5)]'
                                  : 'cb-card-sub hover:bg-white/80 dark:hover:bg-white/10'
                              }`}
                            >
                              <span className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-violet-500 text-white shadow-sm">
                                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                                </span>
                                <span className="text-sm font-bold text-slate-900 dark:text-white">
                                  {copy.options.homeType[homeType]}
                                </span>
                              </span>
                              {active && (
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                              )}
                            </motion.button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <fieldset className="space-y-3">
                      <legend className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {copy.onboarding.purifierLabel}
                      </legend>
                      <div className="grid grid-cols-1 gap-2.5">
                        {[
                          {
                            val: true,
                            label: copy.onboarding.yesPurifier,
                            Icon: ShieldCheck,
                            gradient: 'from-emerald-400 to-teal-500',
                          },
                          {
                            val: false,
                            label: copy.onboarding.noPurifier,
                            Icon: Wind,
                            gradient: 'from-amber-400 to-sky-500',
                          },
                        ].map(({ val, label, Icon, gradient }) => {
                          const active = profile.lifestyle.hasPurifier === val;
                          return (
                            <motion.button
                              key={String(val)}
                              whileHover={{ y: -2 }}
                              whileTap={{ scale: 0.98 }}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                setProfile((prev) => ({
                                  ...prev,
                                  lifestyle: { ...prev.lifestyle, hasPurifier: val },
                                }))
                              }
                              className={`min-h-[82px] px-4 py-4 cb-radius-sm text-left flex items-center justify-between gap-3 transition-all ${
                                active
                                  ? 'bg-emerald-500/14 dark:bg-emerald-400/14 ring-2 ring-emerald-400 shadow-[0_0_24px_-8px_rgba(52,211,153,0.5)]'
                                  : 'cb-card-sub hover:bg-white/80 dark:hover:bg-white/10'
                              }`}
                            >
                              <span className="flex items-center gap-3">
                                <span
                                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-sm`}
                                >
                                  <Icon className="h-5 w-5" aria-hidden="true" />
                                </span>
                                <span className="text-sm font-bold text-slate-900 dark:text-white">
                                  {label}
                                </span>
                              </span>
                              {active && (
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                              )}
                            </motion.button>
                          );
                        })}
                      </div>
                    </fieldset>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Footer Navigation Controls */}
            <div className="pt-5 border-t cb-divider flex items-center justify-between gap-2.5 sm:gap-3">
              {step > 1 ? (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleBack}
                  className="cb-glass min-h-[46px] sm:min-h-[48px] px-3.5 sm:px-5 rounded-2xl text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/10 inline-flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.onboarding.back}</span>
                </motion.button>
              ) : (
                <div />
              )}

              {step < TOTAL_STEPS ? (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={handleNext}
                  className="min-h-[46px] sm:min-h-[50px] px-5 sm:px-7 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 sm:gap-2 shadow-[0_10px_28px_-8px_rgba(52,211,153,0.6)] whitespace-nowrap shrink-0"
                >
                  <span>{copy.onboarding.next}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </motion.button>
              ) : (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  disabled={generatingHandoff}
                  onClick={handleFinish}
                  className="min-h-[46px] sm:min-h-[50px] px-4 sm:px-7 rounded-2xl bg-gradient-to-r from-emerald-500 via-sky-500 to-violet-500 hover:brightness-110 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 sm:gap-2 shadow-[0_10px_30px_-6px_rgba(56,189,248,0.55)] whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.onboarding.generatePlan}</span>
                </motion.button>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 w-full max-w-[900px] mx-auto px-4 sm:px-6 pb-5 pt-2 text-center text-xs text-slate-500 dark:text-slate-400">
        {copy.disclaimer}
      </footer>
    </div>
  );
}
