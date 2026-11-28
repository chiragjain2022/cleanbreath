import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  ClipboardList,
  ExternalLink,
  MapPin,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Type as TypeIcon,
  Users,
  WifiOff,
} from 'lucide-react';
import type {
  AirQualityData,
  ChatMessage,
  CleanBreathPlan,
  CommunityPlan,
  Language,
  LocationProfile,
  TabId,
  TrackerState,
  UserProfile,
} from './types';
import {
  calculateTrackerStats,
  DEMO_PROFILE,
  extractAllActions,
  getAqiSeverity,
  getTodayDateKey,
} from './utils/airQuality';
import {
  createManualAirQuality,
  fetchLiveAirQuality,
  generateCleanBreathPlan,
  isRequestCancelled,
} from './services/api';
import {
  buildAqiCacheKey,
  buildPlanCacheKey,
  clearAllCleanBreathStorage,
  readCache,
  readLatestCachedValue,
  STORAGE_KEYS,
  writeCache,
} from './utils/cache';
import { getCopy } from './utils/i18n';
import { OnboardingWizard } from './components/OnboardingWizard';
import { EmergencyBanner } from './components/EmergencyBanner';
import { PlanDashboard } from './components/PlanDashboard';
import { AtmosphereBackground } from './components/AtmosphereBackground';
import { CleanBreathLogoMark } from './components/VisualPrimitives';
import { LandingScreen } from './components/LandingScreen';
import { ButtonRippleLayer, ToastProvider, useToast } from './components/ToastSystem';
import { computeDailyScore } from './utils/impactAnalytics';

const ImpactPage = lazy(() =>
  import('./components/ImpactPage').then((m) => ({ default: m.ImpactPage }))
);
const AskCleanBreath = lazy(() =>
  import('./components/AskCleanBreath').then((m) => ({ default: m.AskCleanBreath }))
);
const ImpactTracker = lazy(() =>
  import('./components/ImpactTracker').then((m) => ({ default: m.ImpactTracker }))
);
const CommunityMode = lazy(() =>
  import('./components/CommunityMode').then((m) => ({ default: m.CommunityMode }))
);
const AboutMethodologyPage = lazy(() =>
  import('./components/AboutMethodologyPage').then((m) => ({
    default: m.AboutMethodologyPage,
  }))
);
const ManualAqiModal = lazy(() =>
  import('./components/ManualAqiModal').then((m) => ({ default: m.ManualAqiModal }))
);

const VALID_TABS: readonly TabId[] = ['plan', 'chat', 'tracker', 'impact', 'community', 'about'];

function readTabFromHash(): TabId {
  if (typeof window === 'undefined') return 'plan';
  const hash = window.location.hash.replace(/^#/, '').trim().toLowerCase() as TabId;
  return VALID_TABS.includes(hash) ? hash : 'plan';
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function TabLoadingFallback() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="cb-card p-6 space-y-3">
        <div className="cb-shimmer h-6 w-48 rounded-lg" />
        <div className="cb-shimmer h-4 w-72 max-w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="cb-card p-5 space-y-3">
          <div className="cb-shimmer h-40 w-full rounded-2xl" />
        </div>
        <div className="cb-card p-5 space-y-3">
          <div className="cb-shimmer h-40 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <ButtonRippleLayer />
        <AppContent />
      </ToastProvider>
    </MotionConfig>
  );
}

function AppContent() {
  const { showToast } = useToast();
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [profile, setProfile] = useState<UserProfile | null>(() => {
    const saved = readJson<UserProfile>(STORAGE_KEYS.profile);
    if (saved) return saved;
    if (autostart) return DEMO_PROFILE;
    return null;
  });

  const [editingProfile, setEditingProfile] = useState(false);
  const [showLanding, setShowLanding] = useState<boolean>(() => {
    if (profile || autostart) return false;
    try {
      if (typeof window !== 'undefined' && window.sessionStorage.getItem(STORAGE_KEYS.onboardingDraft)) {
        return false;
      }
    } catch {
      // ignore storage errors
    }
    return true;
  });
  const [detectedLandingLocation, setDetectedLandingLocation] = useState<LocationProfile | null>(null);
  const [activeTab, setActiveTabState] = useState<TabId>(() => readTabFromHash());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.lang);
    return saved === 'hi' ? 'hi' : 'en';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
  });

  const [largeText, setLargeText] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.largeText) === 'true';
  });

  const [trackerState, setTrackerState] = useState<TrackerState>(() => {
    const saved = readJson<TrackerState>(STORAGE_KEYS.tracker);
    return saved && saved.history ? saved : { history: {} };
  });

  const [airQuality, setAirQuality] = useState<AirQualityData | null>(null);
  const [aqiLoading, setAqiLoading] = useState(false);
  const [aqiError, setAqiError] = useState<string | null>(null);

  const [plan, setPlan] = useState<CleanBreathPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const saved = readJson<ChatMessage[]>(STORAGE_KEYS.cachedChat);
    return Array.isArray(saved) ? saved.slice(-40) : [];
  });
  const [symptomEmergency, setSymptomEmergency] = useState(false);
  const [communityPlan, setCommunityPlan] = useState<CommunityPlan | null>(() =>
    readJson<CommunityPlan>(STORAGE_KEYS.cachedCommunity)
  );
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const aqiAbortRef = useRef<AbortController | null>(null);
  const planAbortRef = useRef<AbortController | null>(null);
  const initialHydratedRef = useRef(false);

  const setActiveTab = useCallback((tab: TabId) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined' && window.location.hash !== `#${tab}`) {
      try {
        window.history.pushState(null, '', `#${tab}`);
      } catch {
        window.location.hash = `#${tab}`;
      }
    }
  }, []);

  // Support browser Back / Forward navigation across tabs
  useEffect(() => {
    const syncHash = () => {
      setActiveTabState(readTabFromHash());
    };
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, []);

  // Track online/offline connectivity
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Cancel any in-flight network requests on unmount
  useEffect(() => {
    return () => {
      aqiAbortRef.current?.abort();
      planAbortRef.current?.abort();
    };
  }, []);

  // Sync dark mode and large text classes on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(STORAGE_KEYS.theme, darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', largeText);
    localStorage.setItem(STORAGE_KEYS.largeText, String(largeText));
  }, [largeText]);

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem(STORAGE_KEYS.lang, language);
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tracker, JSON.stringify(trackerState));
    } catch {
      // Ignore storage quota errors
    }
  }, [trackerState]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.cachedChat, JSON.stringify(chatMessages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [chatMessages]);

  useEffect(() => {
    try {
      if (communityPlan) {
        localStorage.setItem(STORAGE_KEYS.cachedCommunity, JSON.stringify(communityPlan));
      } else {
        localStorage.removeItem(STORAGE_KEYS.cachedCommunity);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [communityPlan]);

  const handleToggleDarkMode = useCallback(
    (event?: MouseEvent<HTMLButtonElement>) => {
      const next = !darkMode;
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (
        typeof window === 'undefined' ||
        prefersReduced ||
        typeof doc.startViewTransition !== 'function'
      ) {
        setDarkMode(next);
        return;
      }

      const btnRect = event?.currentTarget?.getBoundingClientRect();
      const x =
        event && event.clientX > 0
          ? event.clientX
          : btnRect
            ? btnRect.left + btnRect.width / 2
            : window.innerWidth - 40;
      const y =
        event && event.clientY > 0
          ? event.clientY
          : btnRect
            ? btnRect.top + btnRect.height / 2
            : 28;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const root = document.documentElement;
      root.style.setProperty('--cb-reveal-x', `${Math.round(x)}px`);
      root.style.setProperty('--cb-reveal-y', `${Math.round(y)}px`);
      root.style.setProperty('--cb-reveal-r', `${Math.ceil(maxRadius)}px`);

      try {
        const transition = doc.startViewTransition(() => {
          flushSync(() => {
            setDarkMode(next);
          });
          root.classList.toggle('dark', next);
        }) as { ready?: Promise<void>; finished?: Promise<void> } | undefined;
        transition?.ready?.catch(() => {});
        transition?.finished?.catch(() => {});
      } catch {
        setDarkMode(next);
      }
    },
    [darkMode]
  );

  const requestPlan = useCallback(
    async (
      targetProfile: UserProfile,
      targetAqi: AirQualityData,
      targetLang: Language,
      forceRefresh = false
    ) => {
      const cacheKey = buildPlanCacheKey(targetProfile, targetAqi, targetLang);

      if (!forceRefresh) {
        const cached = readCache<CleanBreathPlan>(STORAGE_KEYS.cachedPlan, cacheKey);
        if (cached) {
          setPlan(cached.data);
          setPlanError(null);
          setPlanLoading(false);
          return;
        }
      }

      // If offline, restore last saved plan instead of failing immediately
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const fallback =
          readCache<CleanBreathPlan>(STORAGE_KEYS.cachedPlan, cacheKey, { allowStale: true })
            ?.data ?? readLatestCachedValue<CleanBreathPlan>(STORAGE_KEYS.cachedPlan)?.data;
        if (fallback) {
          setPlan(fallback);
          setPlanError(null);
          setPlanLoading(false);
          return;
        }
      }

      planAbortRef.current?.abort();
      const controller = new AbortController();
      planAbortRef.current = controller;

      setPlanLoading(true);
      setPlanError(null);
      try {
        const generated = await generateCleanBreathPlan(
          targetProfile,
          targetAqi,
          targetLang,
          controller.signal
        );
        if (controller.signal.aborted) return;
        setPlan(generated);
        writeCache(STORAGE_KEYS.cachedPlan, cacheKey, generated);
        showToast(
          targetLang === 'hi' ? 'योजना अपडेट हो गई' : 'Plan updated',
          'success'
        );
      } catch (err) {
        if (isRequestCancelled(err)) return;
        const staleFallback =
          readCache<CleanBreathPlan>(STORAGE_KEYS.cachedPlan, cacheKey, { allowStale: true })
            ?.data ?? readLatestCachedValue<CleanBreathPlan>(STORAGE_KEYS.cachedPlan)?.data;
        if (staleFallback) {
          setPlan((prev) => prev ?? staleFallback);
        }
        setPlanError(
          err instanceof Error
            ? err.message
            : targetLang === 'hi'
              ? 'अभी CleanBreath योजना तैयार नहीं हो सकी। कृपया फिर से कोशिश करें।'
              : 'Could not generate your CleanBreath plan right now.'
        );
      } finally {
        if (planAbortRef.current === controller) {
          setPlanLoading(false);
        }
      }
    },
    [showToast]
  );

  const loadLiveAqiAndPlan = useCallback(
    async (targetProfile: UserProfile, targetLang: Language, forceRefresh = false) => {
      const aqiKey = buildAqiCacheKey(
        targetProfile.location.latitude,
        targetProfile.location.longitude
      );

      if (!forceRefresh) {
        const cachedAqi = readCache<AirQualityData>(STORAGE_KEYS.cachedAqi, aqiKey);
        if (cachedAqi) {
          setAirQuality(cachedAqi.data);
          setAqiError(null);
          setAqiLoading(false);
          await requestPlan(targetProfile, cachedAqi.data, targetLang, false);
          return;
        }
      }

      // If offline, display last cached AQI + plan instead of throwing
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const offlineAqi =
          readCache<AirQualityData>(STORAGE_KEYS.cachedAqi, aqiKey, { allowStale: true })?.data ??
          readLatestCachedValue<AirQualityData>(STORAGE_KEYS.cachedAqi)?.data;
        if (offlineAqi) {
          setAirQuality(offlineAqi);
          setAqiLoading(false);
          setAqiError(null);
          await requestPlan(targetProfile, offlineAqi, targetLang, false);
          return;
        }
      }

      aqiAbortRef.current?.abort();
      const controller = new AbortController();
      aqiAbortRef.current = controller;

      setAqiLoading(true);
      setAqiError(null);
      try {
        const liveData = await fetchLiveAirQuality(
          targetProfile.location.latitude,
          targetProfile.location.longitude,
          targetLang,
          controller.signal
        );
        if (controller.signal.aborted) return;
        setAirQuality(liveData);
        writeCache(STORAGE_KEYS.cachedAqi, aqiKey, liveData);
        setAqiLoading(false);
        await requestPlan(targetProfile, liveData, targetLang, forceRefresh);
      } catch (err) {
        if (isRequestCancelled(err)) return;
        const staleAqi =
          readCache<AirQualityData>(STORAGE_KEYS.cachedAqi, aqiKey, { allowStale: true })?.data ??
          readLatestCachedValue<AirQualityData>(STORAGE_KEYS.cachedAqi)?.data;
        if (staleAqi) {
          setAirQuality((prev) => prev ?? staleAqi);
          const stalePlan = readLatestCachedValue<CleanBreathPlan>(STORAGE_KEYS.cachedPlan)?.data;
          if (stalePlan) {
            setPlan((prev) => prev ?? stalePlan);
          }
        }
        setAqiLoading(false);
        setAqiError(
          err instanceof Error
            ? err.message
            : targetLang === 'hi'
              ? 'Open-Meteo से लाइव वायु गुणवत्ता डेटा लोड नहीं हो सका।'
              : 'Failed to load live Open-Meteo air quality data.'
        );
      }
    },
    [requestPlan]
  );

  // Initial load once a profile exists
  useEffect(() => {
    if (profile && !initialHydratedRef.current) {
      initialHydratedRef.current = true;
      loadLiveAqiAndPlan(profile, language, false);
    }
  }, [profile, language, loadLiveAqiAndPlan]);

  const handleProfileComplete = (nextProfile: UserProfile) => {
    initialHydratedRef.current = true;
    setProfile(nextProfile);
    setEditingProfile(false);
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(nextProfile));
    } catch {
      // Ignore storage quota errors
    }
    setPlan(null);
    setAirQuality(null);
    setActiveTab('plan');
    loadLiveAqiAndPlan(nextProfile, language, false);
  };

  const handleManualAqiSubmit = (aqiVal: number, pm25Val?: number) => {
    const manual = createManualAirQuality(aqiVal, pm25Val);
    setAirQuality(manual);
    setAqiError(null);
    setManualModalOpen(false);
    if (profile) {
      const aqiKey = buildAqiCacheKey(profile.location.latitude, profile.location.longitude);
      writeCache(STORAGE_KEYS.cachedAqi, aqiKey, manual);
      requestPlan(profile, manual, language, true);
    }
  };

  const handleToggleAction = useCallback((actionId: string) => {
    const todayKey = getTodayDateKey();
    setTrackerState((prev) => {
      const current = prev.history[todayKey] ?? [];
      const exists = current.includes(actionId);
      const updated = exists
        ? current.filter((id) => id !== actionId)
        : [...current, actionId];
      return {
        ...prev,
        history: {
          ...prev.history,
          [todayKey]: updated,
        },
      };
    });
  }, []);

  const handleLanguageChange = (nextLang: Language) => {
    if (nextLang === language) return;
    setLanguage(nextLang);
    if (profile && airQuality && (!plan || plan.language !== nextLang)) {
      requestPlan(profile, airQuality, nextLang, false);
    }
  };

  const handleClearAllData = useCallback(() => {
    aqiAbortRef.current?.abort();
    planAbortRef.current?.abort();
    clearAllCleanBreathStorage();
    initialHydratedRef.current = false;
    setProfile(null);
    setEditingProfile(false);
    setAirQuality(null);
    setAqiError(null);
    setPlan(null);
    setPlanError(null);
    setChatMessages([]);
    setCommunityPlan(null);
    setTrackerState({ history: {} });
    setSymptomEmergency(false);
    setShowLanding(true);
    setActiveTabState('plan');
    if (typeof window !== 'undefined' && window.location.hash) {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // Ignore history restriction
      }
    }
    showToast(getCopy(language).about.clearDataDone, 'info');
  }, [language, showToast]);

  const copy = getCopy(language);
  const allActions = useMemo(() => extractAllActions(plan), [plan]);
  const todayKey = getTodayDateKey();
  const completedToday = trackerState.history[todayKey] ?? [];
  const trackerStats = useMemo(
    () => calculateTrackerStats(allActions, completedToday, airQuality?.pm25 ?? 90),
    [allActions, completedToday, airQuality?.pm25]
  );

  // Persist today's estimated CleanBreath score (0-100) into localStorage trackerState
  useEffect(() => {
    if (allActions.length === 0) return;
    const nextScore = computeDailyScore(
      trackerStats.exposureReducedPct,
      trackerStats.co2AvoidedKg
    );
    setTrackerState((prev) => {
      if ((prev.dailyScores?.[todayKey] ?? -1) === nextScore) return prev;
      return {
        ...prev,
        dailyScores: {
          ...(prev.dailyScores ?? {}),
          [todayKey]: nextScore,
        },
      };
    });
  }, [allActions.length, todayKey, trackerStats.exposureReducedPct, trackerStats.co2AvoidedKg]);

  // Cinematic landing screen before first-time onboarding
  if (!profile && showLanding) {
    return (
      <LandingScreen
        language={language}
        darkMode={darkMode}
        onLanguageChange={setLanguage}
        onToggleDarkMode={handleToggleDarkMode}
        onStart={(loc) => {
          if (loc) setDetectedLandingLocation(loc);
          setShowLanding(false);
        }}
      />
    );
  }

  // Onboarding screen
  if (!profile || editingProfile) {
    const onboardingInitial: UserProfile = profile
      ? profile
      : detectedLandingLocation
        ? { ...DEMO_PROFILE, location: detectedLandingLocation }
        : DEMO_PROFILE;
    return (
      <OnboardingWizard
        initialProfile={onboardingInitial}
        language={language}
        onLanguageChange={setLanguage}
        onComplete={handleProfileComplete}
        onCancel={profile ? () => setEditingProfile(false) : undefined}
      />
    );
  }

  const severity = getAqiSeverity(airQuality?.usAqi ?? 80);

  const navItems: {
    id: TabId;
    label: string;
    mobileLabel: string;
    icon: typeof ClipboardList;
  }[] = [
    {
      id: 'plan',
      label: copy.nav.plan,
      mobileLabel: language === 'hi' ? 'योजना' : 'Plan',
      icon: ClipboardList,
    },
    {
      id: 'chat',
      label: language === 'hi' ? 'AI से पूछें' : 'Ask AI',
      mobileLabel: language === 'hi' ? 'AI पूछें' : 'Ask AI',
      icon: MessageSquare,
    },
    {
      id: 'tracker',
      label: copy.nav.tracker,
      mobileLabel: language === 'hi' ? 'ट्रैकर' : 'Tracker',
      icon: CheckSquare,
    },
    {
      id: 'impact',
      label: copy.nav.impact,
      mobileLabel: language === 'hi' ? 'प्रभाव' : 'Impact',
      icon: BarChart3,
    },
    {
      id: 'community',
      label: copy.nav.community,
      mobileLabel: language === 'hi' ? 'समुदाय' : 'Community',
      icon: Users,
    },
  ];

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 transition-colors duration-500 overflow-x-clip">
        {/* Skip to Main Content link for keyboard & screen-reader users */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-slate-900 focus:text-white focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:shadow-lg"
        >
          {copy.a11y.skipToMain}
        </a>

        {/* Animated AQI-reactive Smog Atmosphere */}
        <AtmosphereBackground aqi={airQuality?.usAqi ?? 140} />

        <div className="relative z-10 lg:flex lg:min-h-screen">
          {/* Desktop Collapsible Slim Glass Sidebar */}
          <aside
            className={`no-print hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen cb-glass-strong border-r cb-divider transition-[width] duration-300 ease-out justify-between ${
              sidebarCollapsed ? 'lg:w-[82px] px-3 py-5' : 'lg:w-[256px] px-4 py-5'
            }`}
          >
            <div className="space-y-6">
              {/* Brand & Collapse Button */}
              <div
                className={`flex items-center ${
                  sidebarCollapsed ? 'flex-col gap-3' : 'justify-between px-1'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]">
                    <CleanBreathLogoMark className="h-5 w-5" />
                  </div>
                  {!sidebarCollapsed && (
                    <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
                      {copy.brand}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                  aria-label={sidebarCollapsed ? copy.a11y.expandSidebar : copy.a11y.collapseSidebar}
                  title={sidebarCollapsed ? copy.a11y.expandSidebar : copy.a11y.collapseSidebar}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Primary Navigation with Shared-Layout Active Pill */}
              <nav aria-label={copy.a11y.primaryNav} className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      aria-current={active ? 'page' : undefined}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`relative w-full min-h-[44px] rounded-2xl flex items-center text-sm font-semibold transition-colors whitespace-nowrap ${
                        sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
                      } ${
                        active
                          ? 'text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="desktop-nav-pill"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className="absolute inset-0 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]"
                        />
                      )}
                      <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                      {!sidebarCollapsed && <span className="relative z-10">{item.label}</span>}
                    </button>
                  );
                })}

                <div className="pt-2.5 mt-2.5 border-t cb-divider">
                  <button
                    type="button"
                    onClick={() => setActiveTab('about')}
                    aria-current={activeTab === 'about' ? 'page' : undefined}
                    title={sidebarCollapsed ? copy.nav.about : undefined}
                    className={`relative w-full min-h-[44px] rounded-2xl flex items-center text-xs font-semibold transition-colors whitespace-nowrap ${
                      sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
                    } ${
                      activeTab === 'about'
                        ? 'text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5'
                    }`}
                  >
                    {activeTab === 'about' && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        className="absolute inset-0 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]"
                      />
                    )}
                    <BookOpen className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                    {!sidebarCollapsed && (
                      <span className="relative z-10 truncate">{copy.nav.about}</span>
                    )}
                  </button>
                </div>
              </nav>

              {/* Active Household Profile Summary */}
              {!sidebarCollapsed ? (
                <div className="cb-card-sub p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {language === 'hi' ? 'सक्रिय घर प्रोफ़ाइल' : 'Saved Household'}
                  </p>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                    {profile.location.name}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {(() => {
                      const parts: string[] = [];
                      if (profile.household.adults > 0) {
                        parts.push(
                          `${profile.household.adults} ${
                            language === 'hi'
                              ? 'वयस्क'
                              : profile.household.adults === 1
                                ? 'adult'
                                : 'adults'
                          }`
                        );
                      }
                      const totalKids =
                        profile.household.infantsToddlers +
                        profile.household.children +
                        profile.household.teens;
                      if (totalKids > 0) {
                        parts.push(
                          `${totalKids} ${
                            language === 'hi' ? 'बच्चे' : totalKids === 1 ? 'child' : 'children'
                          }`
                        );
                      }
                      if (profile.household.elderly > 0) {
                        parts.push(
                          `${profile.household.elderly} ${language === 'hi' ? 'बुजुर्ग' : 'elderly'}`
                        );
                      }
                      if (profile.household.hasAsthmaOrLungHeart) {
                        parts.push(language === 'hi' ? 'श्वसन देखभाल' : 'Respiratory care');
                      }
                      return parts.join(' · ');
                    })()}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(true)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.controls.editProfile}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  aria-label={copy.controls.editProfile}
                  title={copy.controls.editProfile}
                  className="w-full min-h-[44px] rounded-2xl cb-glass-subtle flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Sidebar Accessibility Footer (A+ Large Text) */}
            <div className="pt-4 border-t cb-divider">
              <button
                type="button"
                onClick={() => setLargeText((v) => !v)}
                aria-pressed={largeText}
                aria-label={copy.controls.largeText}
                title={copy.controls.largeText}
                className={`w-full min-h-[44px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all ${
                  largeText
                    ? 'bg-emerald-500 border-emerald-400 text-white shadow-sm'
                    : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-white/10'
                }`}
              >
                <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>{copy.controls.largeText} (A+)</span>}
              </button>
            </div>
          </aside>

          {/* Main Column: Sticky Glass Top Bar + Content Viewport */}
          <div className="flex-1 min-w-0 flex flex-col">
            <header className="no-print sticky top-0 z-30 h-14 lg:h-16 px-3 sm:px-6 lg:px-8 cb-glass-strong border-b cb-divider flex items-center justify-between gap-2">
              {/* Left: Brand Logo Mark + Location Pill */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="lg:hidden flex items-center gap-2 shrink-0">
                  <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-sm">
                    <CleanBreathLogoMark className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                  </div>
                  <span className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                    {copy.brand}
                  </span>
                </div>

                <div className="hidden sm:flex items-center gap-2 min-w-0">
                  <span className="lg:hidden text-slate-300 dark:text-white/20 shrink-0" aria-hidden="true">
                    /
                  </span>
                  <MapPin
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {profile.location.name}
                  </span>
                  {airQuality && (
                    <span
                      className={`hidden lg:inline-flex items-center gap-1.5 rounded-full bg-slate-900/5 dark:bg-white/10 px-2.5 py-0.5 text-xs font-semibold font-mono-tabular whitespace-nowrap ${severity.textClass}`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: severity.accentHex }}
                        aria-hidden="true"
                      />
                      <span>
                        AQI {Math.round(airQuality.usAqi)} ·{' '}
                        {language === 'hi' ? severity.labelHi : severity.labelEn}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              {/* Right: EN/हिं Switcher, Dark/Light Toggle, Refresh Button */}
              <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                {/* Language Switcher (EN / हिं) */}
                <div
                  role="group"
                  aria-label={copy.a11y.languageSwitcher}
                  className="cb-glass-subtle inline-flex rounded-full p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('en')}
                    aria-pressed={language === 'en'}
                    className={`min-h-[36px] min-w-[34px] sm:min-h-[40px] sm:min-w-[40px] px-2 sm:px-2.5 rounded-full text-[11px] sm:text-xs font-bold transition-all ${
                      language === 'en'
                        ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('hi')}
                    aria-pressed={language === 'hi'}
                    className={`min-h-[36px] min-w-[34px] sm:min-h-[40px] sm:min-w-[40px] px-2 sm:px-2.5 rounded-full text-[11px] sm:text-xs font-bold transition-all ${
                      language === 'hi'
                        ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    हिं
                  </button>
                </div>

                {/* Dark / Light Mode Toggle with Circular Reveal */}
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  type="button"
                  onClick={handleToggleDarkMode}
                  aria-pressed={darkMode}
                  aria-label={darkMode ? copy.a11y.switchToLight : copy.a11y.switchToDark}
                  className="cb-glass-subtle min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-full text-slate-700 dark:text-amber-300 hover:bg-white/80 dark:hover:bg-white/15 transition-colors"
                >
                  {darkMode ? (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  )}
                </motion.button>

                {/* Mobile Edit Profile trigger */}
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  aria-label={copy.controls.editProfile}
                  className="lg:hidden cb-glass-subtle min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>

                {/* Refresh Button with Spinning Animation */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={() => loadLiveAqiAndPlan(profile, language, true)}
                  disabled={aqiLoading}
                  aria-label={copy.controls.refreshAqi}
                  className="min-h-[40px] min-w-[40px] sm:min-h-[44px] px-2.5 sm:px-4 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_20px_-6px_rgba(52,211,153,0.55)] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 shrink-0 ${aqiLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">{copy.controls.refreshAqi}</span>
                </motion.button>
              </div>
            </header>

            {/* Main Content Viewport (max-w-[1280px], 8px spacing scale) */}
            <main
              id="main-content"
              tabIndex={-1}
              className="flex-1 min-w-0 px-3 py-5 sm:px-6 lg:px-8 lg:py-8 pb-28 lg:pb-12 focus:outline-none"
            >
              <div className="max-w-[1280px] mx-auto space-y-6">
                {/* Offline Notice Banner */}
                {isOffline && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="no-print cb-card border-amber-400/45 bg-amber-500/12 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-100"
                  >
                    <WifiOff className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="font-bold">{copy.offline.bannerTitle}: </span>
                      <span>{copy.offline.bannerBody}</span>
                    </div>
                  </div>
                )}

                {/* Prominent Emergency / Doctor Banner (AQI > 300 or symptoms) */}
                <EmergencyBanner
                  aqiEmergency={Boolean(airQuality && airQuality.usAqi > 300)}
                  symptomEmergency={symptomEmergency}
                  aqiValue={airQuality?.usAqi}
                  language={language}
                  onDismissSymptom={() => setSymptomEmergency(false)}
                />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Suspense fallback={<TabLoadingFallback />}>
                      {activeTab === 'plan' && (
                        <PlanDashboard
                          profile={profile}
                          airQuality={airQuality}
                          aqiLoading={aqiLoading}
                          aqiError={aqiError}
                          plan={plan}
                          planLoading={planLoading}
                          planError={planError}
                          language={language}
                          completedIds={completedToday}
                          trackerStats={trackerStats}
                          onToggleAction={handleToggleAction}
                          onRefreshAqi={() => loadLiveAqiAndPlan(profile, language, true)}
                          onRetryPlan={() => {
                            if (airQuality) {
                              requestPlan(profile, airQuality, language, true);
                            } else {
                              loadLiveAqiAndPlan(profile, language, true);
                            }
                          }}
                          onOpenManualAqi={() => setManualModalOpen(true)}
                        />
                      )}

                      {activeTab === 'impact' && (
                        <ImpactPage
                          profile={profile}
                          airQuality={airQuality}
                          aqiLoading={aqiLoading}
                          trackerState={trackerState}
                          stats={trackerStats}
                          language={language}
                          darkMode={darkMode}
                          onGoToTracker={() => setActiveTab('tracker')}
                        />
                      )}

                      {activeTab === 'chat' && (
                        <AskCleanBreath
                          profile={profile}
                          airQuality={airQuality}
                          language={language}
                          messages={chatMessages}
                          onMessagesChange={setChatMessages}
                          onEmergencyDetected={() => setSymptomEmergency(true)}
                        />
                      )}

                      {activeTab === 'tracker' && (
                        <ImpactTracker
                          actions={allActions}
                          trackerState={trackerState}
                          stats={trackerStats}
                          language={language}
                          onToggleAction={handleToggleAction}
                          onGoToPlan={() => setActiveTab('plan')}
                        />
                      )}

                      {activeTab === 'community' && (
                        <CommunityMode
                          profile={profile}
                          airQuality={airQuality}
                          language={language}
                          communityPlan={communityPlan}
                          onCommunityPlanChange={setCommunityPlan}
                        />
                      )}

                      {activeTab === 'about' && (
                        <AboutMethodologyPage
                          language={language}
                          onGoToPlan={() => setActiveTab('plan')}
                          onClearData={handleClearAllData}
                        />
                      )}
                    </Suspense>
                  </motion.div>
                </AnimatePresence>

                {/* Persistent Honest Disclaimer & Citations Footer */}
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
                        {language === 'hi'
                          ? 'अस्वीकरण और डेटा स्रोत'
                          : 'Safety Disclaimer & Guidelines'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveTab('about')}
                        className="no-print min-h-[36px] inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 hover:underline underline-offset-2"
                      >
                        <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{copy.nav.about}</span>
                      </button>
                      <a
                        href="https://www.who.int/publications/i/item/9789240034228"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] inline-flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-300 underline-offset-2 hover:underline"
                      >
                        <span>WHO AQG 2021</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <a
                        href="https://cpcb.nic.in/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] inline-flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-300 underline-offset-2 hover:underline"
                      >
                        <span>CPCB India</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <a
                        href="https://open-meteo.com/en/docs/air-quality-api"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] inline-flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-300 underline-offset-2 hover:underline"
                      >
                        <span>Open-Meteo</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                  <p>{copy.disclaimer}</p>
                </footer>
              </div>
            </main>
          </div>
        </div>

        {/* Mobile Floating Rounded Glass Bottom Tab Bar (58px height) */}
        <nav
          aria-label={copy.a11y.mobileNav}
          className="no-print lg:hidden fixed bottom-3 left-3 right-3 z-40 h-[58px] rounded-full cb-glass-strong grid grid-cols-5 items-center p-1 shadow-[0_14px_40px_-10px_rgba(2,6,23,0.45)]"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-full transition-colors px-0.5 ${
                  active
                    ? 'text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 shadow-[0_6px_18px_-4px_rgba(52,211,153,0.6)]"
                  />
                )}
                <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span className="relative z-10 text-[10px] leading-tight whitespace-nowrap truncate max-w-full">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Manual AQI Fallback Modal (lazy-loaded) */}
        {manualModalOpen && (
          <Suspense fallback={null}>
            <ManualAqiModal
              open={manualModalOpen}
              initialAqi={airQuality?.usAqi}
              language={language}
              onClose={() => setManualModalOpen(false)}
              onSubmit={handleManualAqiSubmit}
            />
          </Suspense>
        )}
      </div>
  );
}
