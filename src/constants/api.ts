/**
 * @fileoverview External API URLs, Gemini model fallback order, request timeouts, and input limits.
 */

/** Ordered Gemini models tried sequentially on rate limits or transient model errors. */
export const GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
] as const;

/** Primary Gemini model identifier exposed on health checks and search grounding. */
export const PRIMARY_GEMINI_MODEL = GEMINI_MODELS[0];

/** Standardised timeout durations (in milliseconds) for client and server network calls. */
export const API_TIMEOUTS_MS = {
  OPEN_METEO_AIR_QUALITY: 12_000,
  OPEN_METEO_GEOCODING: 8_000,
  NOMINATIM_REVERSE: 6_000,
  PLAN_GENERATION: 55_000,
  CHAT_RESPONSE: 35_000,
  COMMUNITY_GENERATION: 45_000,
  GEMINI_SERVER_CALL: 45_000,
  SEARCH_GROUNDING_CALL: 25_000,
  SEARCH_COOLDOWN: 10 * 60 * 1000,
  DEBOUNCE_SEARCH: 280,
} as const;

/** HTTPS-only external API endpoints used by CleanBreath. */
export const EXTERNAL_API_URLS = {
  openMeteoAirQuality: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  openMeteoGeocoding: 'https://geocoding-api.open-meteo.com/v1/search',
  nominatimReverse: 'https://nominatim.openstreetmap.org/reverse',
} as const;

/** Maximum safe text input lengths and numeric bounds enforced on client and server. */
export const INPUT_LIMITS = {
  citySearch: 80,
  orgName: 100,
  chatMessage: 1000,
  householdMemberMax: 15,
  pm25Max: 1500,
} as const;
