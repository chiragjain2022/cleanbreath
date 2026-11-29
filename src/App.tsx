/**
 * @fileoverview CleanBreath root application shell composing context providers,
 * lazy-loaded feature views, per-page error boundaries, and persistent chrome.
 */

import { WifiOff } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import React, {
  lazy,
  type MouseEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { LandingScreen, OnboardingWizard } from '@/components/features/onboarding';
import { EmergencyBanner, PlanDashboard } from '@/components/features/plan';
import {
  AppFooter,
  AppHeader,
  AppSidebar,
  AtmosphereBackground,
  buildPrimaryNavItems,
  MobileBottomNav,
} from '@/components/layout';
import {
  ButtonRippleLayer,
  ErrorBoundary,
  PageLoadingSkeleton,
  ToastProvider,
  useToast,
} from '@/components/ui';
import { AQI_THRESHOLDS, DEMO_PROFILE, STORAGE_KEYS } from '@/constants';
import { CleanBreathProvider, useCleanBreath } from '@/context';
import {
  safeReadLocalStorage,
  safeWriteLocalStorage,
  useAirQualityAndPlan,
  useTrackerState,
} from '@/hooks';
import { getCopy } from '@/i18n';
import type {
  ChatMessage,
  CommunityPlan,
  Language,
  LocationProfile,
  TabId,
  UserProfile,
} from '@/types';
import { clearAllCleanBreathStorage } from '@/utils/cache';
import { logger } from '@/utils/logger';
import { runCircularThemeTransition } from '@/utils/themeTransition';

const ImpactPage = lazy(() =>
  import('@/components/features/impact/ImpactPage').then((module) => ({
    default: module.ImpactPage,
  }))
);
const AskCleanBreath = lazy(() =>
  import('@/components/features/chat/AskCleanBreath').then((module) => ({
    default: module.AskCleanBreath,
  }))
);
const ImpactTracker = lazy(() =>
  import('@/components/features/impact/ImpactTracker').then((module) => ({
    default: module.ImpactTracker,
  }))
);
const CommunityMode = lazy(() =>
  import('@/components/features/community/CommunityMode').then((module) => ({
    default: module.CommunityMode,
  }))
);
const AboutMethodologyPage = lazy(() =>
  import('@/components/features/about/AboutMethodologyPage').then((module) => ({
    default: module.AboutMethodologyPage,
  }))
);
const ManualAqiModal = lazy(() =>
  import('@/components/features/plan/ManualAqiModal').then((module) => ({
    default: module.ManualAqiModal,
  }))
);

const VALID_TABS: readonly TabId[] = ['plan', 'chat', 'tracker', 'impact', 'community', 'about'];

function readTabFromHash(): TabId {
  if (typeof window === 'undefined') {
    return 'plan';
  }
  const hash = window.location.hash.replace(/^#/, '').trim().toLowerCase() as TabId;
  return VALID_TABS.includes(hash) ? hash : 'plan';
}

function hasSavedOnboardingDraft(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return Boolean(window.sessionStorage.getItem(STORAGE_KEYS.onboardingDraft));
  } catch (storageError: unknown) {
    logger.warn('App', 'Unable to inspect onboarding draft sessionStorage', {
      reason: storageError instanceof Error ? storageError.message : String(storageError),
    });
    return false;
  }
}

/**
 * Top-level CleanBreath component wrapping motion, context, toast notifications, and ripple effects.
 */
export default function App(): React.ReactElement {
  return (
    <MotionConfig reducedMotion="user">
      <CleanBreathProvider>
        <ToastProvider>
          <ButtonRippleLayer />
          <AppShell />
        </ToastProvider>
      </CleanBreathProvider>
    </MotionConfig>
  );
}

function AppShell(): React.ReactElement {
  const { showToast } = useToast();
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    isOnline,
  } = useCleanBreath();

  const isDarkMode = theme === 'dark';
  const isOffline = !isOnline;

  const isAutostart = useMemo(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [profile, setProfile] = useState<UserProfile | null>(() => {
    const saved = safeReadLocalStorage<UserProfile | null>(STORAGE_KEYS.profile, null);
    return saved ?? (isAutostart ? DEMO_PROFILE : null);
  });

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isLandingVisible, setIsLandingVisible] = useState<boolean>(
    () => !profile && !isAutostart && !hasSavedOnboardingDraft()
  );
  const [detectedLandingLocation, setDetectedLandingLocation] =
    useState<LocationProfile | null>(null);
  const [activeTab, setActiveTabState] = useState<TabId>(() => readTabFromHash());
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [hasSymptomEmergency, setHasSymptomEmergency] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const saved = safeReadLocalStorage<ChatMessage[]>(STORAGE_KEYS.cachedChat, []);
    return Array.isArray(saved) ? saved.slice(-40) : [];
  });
  const [communityPlan, setCommunityPlan] = useState<CommunityPlan | null>(() =>
    safeReadLocalStorage<CommunityPlan | null>(STORAGE_KEYS.cachedCommunity, null)
  );

  const initialHydratedRef = useRef(false);

  const handlePlanUpdatedToast = useCallback(
    (targetLang: Language): void => {
      showToast(targetLang === 'hi' ? 'योजना अपडेट हो गई' : 'Plan updated', 'success');
    },
    [showToast]
  );

  const {
    airQuality,
    isAqiLoading,
    aqiError,
    plan,
    isPlanLoading,
    planError,
    requestPlan,
    loadLiveAqiAndPlan,
    applyManualAqi,
    resetAll: resetAqiAndPlan,
  } = useAirQualityAndPlan(handlePlanUpdatedToast);

  const {
    allActions,
    completedToday,
    trackerStats,
    effectiveTrackerState,
    toggleAction,
    resetTracker,
  } = useTrackerState(plan, airQuality?.pm25 ?? 90);

  const setActiveTab = useCallback((tab: TabId): void => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined' && window.location.hash !== `#${tab}`) {
      try {
        window.history.pushState(null, '', `#${tab}`);
      } catch (historyError: unknown) {
        logger.warn('App', 'history.pushState unavailable; falling back to location.hash', {
          reason: historyError instanceof Error ? historyError.message : String(historyError),
        });
        window.location.hash = `#${tab}`;
      }
    }
  }, []);

  useEffect(() => {
    const syncHash = (): void => setActiveTabState(readTabFromHash());
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, []);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.cachedChat, chatMessages.slice(-40));
  }, [chatMessages]);

  useEffect(() => {
    if (communityPlan) {
      safeWriteLocalStorage(STORAGE_KEYS.cachedCommunity, communityPlan);
      return;
    }
    try {
      window.localStorage.removeItem(STORAGE_KEYS.cachedCommunity);
    } catch (storageError: unknown) {
      logger.warn('App', 'Unable to clear cached community plan', {
        reason: storageError instanceof Error ? storageError.message : String(storageError),
      });
    }
  }, [communityPlan]);

  useEffect(() => {
    if (profile && !initialHydratedRef.current) {
      initialHydratedRef.current = true;
      void loadLiveAqiAndPlan(profile, language, false);
    }
  }, [profile, language, loadLiveAqiAndPlan]);

  const handleToggleDarkMode = useCallback(
    (event?: MouseEvent<HTMLButtonElement>): void => {
      runCircularThemeTransition(
        !isDarkMode,
        (nextIsDark) => setTheme(nextIsDark ? 'dark' : 'light'),
        event
      );
    },
    [isDarkMode, setTheme]
  );

  const handleLanguageChange = useCallback(
    (nextLang: Language): void => {
      if (nextLang === language) {
        return;
      }
      setLanguage(nextLang);
      if (profile && airQuality && (!plan || plan.language !== nextLang)) {
        void requestPlan(profile, airQuality, nextLang, false);
      }
    },
    [airQuality, language, plan, profile, requestPlan, setLanguage]
  );

  const handleProfileComplete = useCallback(
    (nextProfile: UserProfile): void => {
      initialHydratedRef.current = true;
      setProfile(nextProfile);
      setIsEditingProfile(false);
      safeWriteLocalStorage(STORAGE_KEYS.profile, nextProfile);
      resetAqiAndPlan();
      setActiveTab('plan');
      void loadLiveAqiAndPlan(nextProfile, language, false);
    },
    [language, loadLiveAqiAndPlan, resetAqiAndPlan, setActiveTab]
  );

  const handleManualAqiSubmit = useCallback(
    (aqiValue: number, pm25Value?: number): void => {
      setIsManualModalOpen(false);
      applyManualAqi(aqiValue, pm25Value, profile, language);
    },
    [applyManualAqi, language, profile]
  );

  const handleClearAllData = useCallback((): void => {
    resetAqiAndPlan();
    resetTracker();
    clearAllCleanBreathStorage();
    initialHydratedRef.current = false;
    setProfile(null);
    setIsEditingProfile(false);
    setChatMessages([]);
    setCommunityPlan(null);
    setHasSymptomEmergency(false);
    setIsLandingVisible(true);
    setActiveTabState('plan');
    if (typeof window !== 'undefined' && window.location.hash) {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (historyError: unknown) {
        logger.warn('App', 'Unable to clear URL hash after data reset', {
          reason: historyError instanceof Error ? historyError.message : String(historyError),
        });
      }
    }
    showToast(getCopy(language).about.clearDataDone, 'info');
  }, [language, resetAqiAndPlan, resetTracker, showToast]);

  if (!profile && isLandingVisible) {
    return (
      <ErrorBoundary scopeName="LandingScreen" language={language}>
        <LandingScreen
          language={language}
          darkMode={isDarkMode}
          onLanguageChange={setLanguage}
          onToggleDarkMode={handleToggleDarkMode}
          onStart={(detectedLocation) => {
            if (detectedLocation) {
              setDetectedLandingLocation(detectedLocation);
            }
            setIsLandingVisible(false);
          }}
        />
      </ErrorBoundary>
    );
  }

  if (!profile || isEditingProfile) {
    const onboardingInitial: UserProfile =
      profile ??
      (detectedLandingLocation
        ? { ...DEMO_PROFILE, location: detectedLandingLocation }
        : DEMO_PROFILE);
    return (
      <ErrorBoundary scopeName="OnboardingWizard" language={language}>
        <OnboardingWizard
          initialProfile={onboardingInitial}
          language={language}
          onLanguageChange={setLanguage}
          onComplete={handleProfileComplete}
          onCancel={profile ? () => setIsEditingProfile(false) : undefined}
        />
      </ErrorBoundary>
    );
  }

  const copy = getCopy(language);
  const navItems = buildPrimaryNavItems(language);

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 transition-colors duration-500 overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-slate-900 focus:text-white focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        {copy.a11y.skipToMain}
      </a>

      <AtmosphereBackground aqi={airQuality?.usAqi ?? 140} />

      <div className="relative z-10 lg:flex lg:min-h-screen">
        <AppSidebar
          profile={profile}
          language={language}
          activeTab={activeTab}
          navItems={navItems}
          isCollapsed={isSidebarCollapsed}
          isLargeText={largeText}
          isHighContrast={highContrast}
          onToggleCollapse={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
          onSelectTab={setActiveTab}
          onEditProfile={() => setIsEditingProfile(true)}
          onToggleLargeText={() => setLargeText((enabled) => !enabled)}
          onToggleHighContrast={() => setHighContrast((enabled) => !enabled)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <AppHeader
            profile={profile}
            airQuality={airQuality}
            language={language}
            isDarkMode={isDarkMode}
            isAqiLoading={isAqiLoading}
            onLanguageChange={handleLanguageChange}
            onToggleDarkMode={handleToggleDarkMode}
            onEditProfile={() => setIsEditingProfile(true)}
            onRefreshAqi={() => void loadLiveAqiAndPlan(profile, language, true)}
          />

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 min-w-0 px-3 py-5 sm:px-6 lg:px-8 lg:py-8 pb-28 lg:pb-12 focus:outline-none"
          >
            <div className="max-w-[1280px] mx-auto space-y-6">
              {isOffline && (
                <div
                  role="status"
                  aria-live="polite"
                  className="no-print cb-card border-amber-400/45 bg-amber-500/12 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-100"
                >
                  <WifiOff
                    className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="font-bold">{copy.offline.bannerTitle}: </span>
                    <span>{copy.offline.bannerBody}</span>
                  </div>
                </div>
              )}

              <EmergencyBanner
                aqiEmergency={Boolean(
                  airQuality && airQuality.usAqi >= AQI_THRESHOLDS.EMERGENCY_MIN
                )}
                symptomEmergency={hasSymptomEmergency}
                aqiValue={airQuality?.usAqi}
                language={language}
                onDismissSymptom={() => setHasSymptomEmergency(false)}
              />

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <ErrorBoundary key={`eb-${activeTab}`} scopeName={`Page:${activeTab}`} language={language}>
                    <Suspense fallback={<PageLoadingSkeleton />}>
                      {activeTab === 'plan' && (
                        <PlanDashboard
                          profile={profile}
                          airQuality={airQuality}
                          aqiLoading={isAqiLoading}
                          aqiError={aqiError}
                          plan={plan}
                          planLoading={isPlanLoading}
                          planError={planError}
                          language={language}
                          completedIds={completedToday}
                          trackerStats={trackerStats}
                          onToggleAction={toggleAction}
                          onRefreshAqi={() => void loadLiveAqiAndPlan(profile, language, true)}
                          onRetryPlan={() => {
                            if (airQuality) {
                              void requestPlan(profile, airQuality, language, true);
                            } else {
                              void loadLiveAqiAndPlan(profile, language, true);
                            }
                          }}
                          onOpenManualAqi={() => setIsManualModalOpen(true)}
                        />
                      )}

                      {activeTab === 'impact' && (
                        <ImpactPage
                          profile={profile}
                          airQuality={airQuality}
                          aqiLoading={isAqiLoading}
                          trackerState={effectiveTrackerState}
                          stats={trackerStats}
                          language={language}
                          darkMode={isDarkMode}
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
                          onEmergencyDetected={() => setHasSymptomEmergency(true)}
                        />
                      )}

                      {activeTab === 'tracker' && (
                        <ImpactTracker
                          actions={allActions}
                          trackerState={effectiveTrackerState}
                          stats={trackerStats}
                          language={language}
                          onToggleAction={toggleAction}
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
                  </ErrorBoundary>
                </motion.div>
              </AnimatePresence>

              <AppFooter language={language} onOpenAbout={() => setActiveTab('about')} />
            </div>
          </main>
        </div>
      </div>

      <MobileBottomNav
        language={language}
        activeTab={activeTab}
        navItems={navItems}
        onSelectTab={setActiveTab}
      />

      {isManualModalOpen && (
        <Suspense fallback={null}>
          <ManualAqiModal
            open={isManualModalOpen}
            initialAqi={airQuality?.usAqi}
            language={language}
            onClose={() => setIsManualModalOpen(false)}
            onSubmit={handleManualAqiSubmit}
          />
        </Suspense>
      )}
    </div>
  );
}
