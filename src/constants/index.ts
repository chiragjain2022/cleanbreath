import type { LocationProfile, UserProfile } from '../types';

/** US AQI category upper boundaries used consistently across gauge, pills, charts, and alerts. */
export const AQI_THRESHOLDS = {
  goodMax: 50,
  moderateMax: 100,
  poorMax: 200,
  veryPoorMax: 300,
  emergencyMin: 301,
  scaleMax: 500,
  manualMax: 999,
} as const;

/** Canonical colour tokens for AQI severity levels and recommendation categories. */
export const AQI_COLORS = {
  good: '#059669',
  moderate: '#d97706',
  poor: '#ea580c',
  veryPoor: '#dc2626',
  severe: '#991b1b',
  severeAccent: '#b91c1c',
} as const;

export const CATEGORY_ACCENTS = {
  routine: '#38BDF8',
  indoor: '#34D399',
  swap: '#FBBF24',
  member: '#A78BFA',
} as const;

/** Client-side cache duration (10 minutes) for live AQI and AI plan responses. */
export const CACHE_TTL_MS = 10 * 60 * 1000;

/** Centralized browser storage keys so persistence and data-clearing stay strictly in sync. */
export const STORAGE_KEYS = {
  profile: 'cleanbreath_profile_v1',
  tracker: 'cleanbreath_tracker_v1',
  lang: 'cleanbreath_lang_v1',
  theme: 'cleanbreath_theme_v1',
  largeText: 'cleanbreath_large_text_v1',
  highContrast: 'cleanbreath_high_contrast_v1',
  cachedAqi: 'cleanbreath_aqi_cache_v1',
  cachedPlan: 'cleanbreath_plan_cache_v1',
  cachedChat: 'cleanbreath_chat_v1',
  cachedCommunity: 'cleanbreath_community_v1',
  onboardingDraft: 'cleanbreath_onboarding_draft_v1',
} as const;

/** HTTPS-only external API endpoints used by CleanBreath. */
export const EXTERNAL_API_URLS = {
  openMeteoAirQuality: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  openMeteoGeocoding: 'https://geocoding-api.open-meteo.com/v1/search',
  nominatimReverse: 'https://nominatim.openstreetmap.org/reverse',
} as const;

/** Conservative default fallback location when geolocation is denied or unavailable. */
export const DEFAULT_LOCATION: LocationProfile = {
  name: 'Delhi NCR',
  region: 'Delhi',
  country: 'India',
  latitude: 28.6139,
  longitude: 77.209,
  source: 'default',
};

/** Representative North Indian household profile used for quick-start defaults and demos. */
export const DEMO_PROFILE: UserProfile = {
  location: DEFAULT_LOCATION,
  household: {
    adults: 2,
    infantsToddlers: 1,
    children: 0,
    teens: 0,
    elderly: 1,
    hasAsthmaOrLungHeart: true,
    hasPregnancy: false,
    hasPets: false,
  },
  lifestyle: {
    commuteMode: 'two_wheeler',
    cookingFuel: 'lpg_png',
    heatingMethod: 'electric_oil',
    homeType: 'apartment',
    hasPurifier: false,
  },
};

/** Quick-pick smog-affected cities across South Asia. */
export const PRESET_CITIES: readonly LocationProfile[] = [
  { name: 'Delhi NCR', region: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, source: 'search' },
  { name: 'Gurugram', region: 'Haryana', country: 'India', latitude: 28.4595, longitude: 77.0266, source: 'search' },
  { name: 'Noida', region: 'Uttar Pradesh', country: 'India', latitude: 28.5355, longitude: 77.391, source: 'search' },
  { name: 'Lucknow', region: 'Uttar Pradesh', country: 'India', latitude: 26.8467, longitude: 80.9462, source: 'search' },
  { name: 'Patna', region: 'Bihar', country: 'India', latitude: 25.5941, longitude: 85.1376, source: 'search' },
  { name: 'Mumbai', region: 'Maharashtra', country: 'India', latitude: 19.076, longitude: 72.8777, source: 'search' },
  { name: 'Kolkata', region: 'West Bengal', country: 'India', latitude: 22.5726, longitude: 88.3639, source: 'search' },
  { name: 'Bengaluru', region: 'Karnataka', country: 'India', latitude: 12.9716, longitude: 77.5946, source: 'search' },
  { name: 'Chandigarh', region: 'Punjab & Haryana', country: 'India', latitude: 30.7333, longitude: 76.7794, source: 'search' },
  { name: 'Lahore', region: 'Punjab', country: 'Pakistan', latitude: 31.5204, longitude: 74.3587, source: 'search' },
];

/** Maximum safe text input lengths enforced on both client and server. */
export const INPUT_LIMITS = {
  citySearch: 80,
  orgName: 100,
  chatMessage: 1000,
  householdMemberMax: 15,
} as const;
