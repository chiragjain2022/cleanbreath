import type {
  AirQualityData,
  ChatMessage,
  CleanBreathPlan,
  CommunityAudience,
  CommunityPlan,
  HourlyForecastPoint,
  Language,
  LocationProfile,
  UserProfile,
} from '../types';
import { EXTERNAL_API_URLS, INPUT_LIMITS } from '../constants';
import { formatFriendlyApiError } from '../utils/errorMessages';
import {
  normalizeCleanBreathPlan,
  normalizeCommunityPlan,
  sanitizeUserInput,
} from '../utils/planSanitizer';

export class RequestCancelledError extends Error {
  constructor() {
    super('REQUEST_CANCELLED');
    this.name = 'RequestCancelledError';
  }
}

export function isRequestCancelled(err: unknown): boolean {
  return err instanceof RequestCancelledError || (err instanceof Error && err.name === 'RequestCancelledError');
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000,
  externalSignal?: AbortSignal
): Promise<Response> {
  if (externalSignal?.aborted) {
    throw new RequestCancelledError();
  }

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (externalSignal?.aborted && !timedOut) {
      throw new RequestCancelledError();
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function parseJsonSafely<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function searchCities(
  query: string,
  language: Language = 'en',
  signal?: AbortSignal
): Promise<LocationProfile[]> {
  const trimmed = sanitizeUserInput(query, INPUT_LIMITS.citySearch);
  if (trimmed.length < 2) return [];

  const url = `${EXTERNAL_API_URLS.openMeteoGeocoding}?name=${encodeURIComponent(
    trimmed
  )}&count=6&language=en&format=json`;

  try {
    const res = await fetchWithTimeout(url, {}, 10000, signal);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await parseJsonSafely<{
      results?: Array<{
        name: string;
        admin1?: string;
        country?: string;
        latitude: number;
        longitude: number;
      }>;
    }>(res);

    return (data?.results ?? [])
      .filter(
        (item) =>
          typeof item.name === 'string' &&
          Number.isFinite(item.latitude) &&
          Number.isFinite(item.longitude)
      )
      .map((item) => ({
        name: sanitizeUserInput(item.name, INPUT_LIMITS.citySearch),
        region: item.admin1 ? sanitizeUserInput(item.admin1, 60) : undefined,
        country: item.country ? sanitizeUserInput(item.country, 60) : undefined,
        latitude: item.latitude,
        longitude: item.longitude,
        source: 'search' as const,
      }));
  } catch (err) {
    if (isRequestCancelled(err)) throw err;
    throw new Error(formatFriendlyApiError(err, 'search', language), { cause: err });
  }
}

export async function reverseLookupCity(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<LocationProfile> {
  try {
    const url = `${EXTERNAL_API_URLS.nominatimReverse}?format=json&lat=${latitude}&lon=${longitude}&zoom=10`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'application/json' } },
      7000,
      signal
    );
    if (res.ok) {
      const data = await parseJsonSafely<{
        address?: {
          city?: string;
          town?: string;
          suburb?: string;
          state_district?: string;
          state?: string;
          country?: string;
        };
      }>(res);
      const addr = data?.address;
      const cityName = sanitizeUserInput(
        addr?.city || addr?.town || addr?.suburb || addr?.state_district || 'Your Location',
        INPUT_LIMITS.citySearch
      );
      return {
        name: cityName || 'Your Location',
        region: addr?.state ? sanitizeUserInput(addr.state, 60) : undefined,
        country: addr?.country ? sanitizeUserInput(addr.country, 60) : undefined,
        latitude,
        longitude,
        source: 'geolocation',
      };
    }
  } catch (err) {
    if (isRequestCancelled(err)) throw err;
    // Graceful fallback with exact coordinates if reverse geocoding is blocked
  }

  return {
    name: `Location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`,
    latitude,
    longitude,
    source: 'geolocation',
  };
}

function finiteNonNeg(val: unknown): number | undefined {
  if (val === null || val === undefined) return undefined;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export async function fetchLiveAirQuality(
  latitude: number,
  longitude: number,
  language: Language = 'en',
  signal?: AbortSignal
): Promise<AirQualityData> {
  const url = `${EXTERNAL_API_URLS.openMeteoAirQuality}?latitude=${encodeURIComponent(
    latitude.toFixed(4)
  )}&longitude=${encodeURIComponent(
    longitude.toFixed(4)
  )}&current=us_aqi,european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&forecast_days=2&timezone=auto`;

  try {
    const res = await fetchWithTimeout(url, {}, 12000, signal);
    if (!res.ok) {
      throw new Error(`Open-Meteo returned HTTP ${res.status}`);
    }

    const data = await parseJsonSafely<{
      timezone?: string;
      current?: {
        time?: string;
        us_aqi?: number | null;
        european_aqi?: number | null;
        pm2_5?: number | null;
        pm10?: number | null;
        nitrogen_dioxide?: number | null;
        ozone?: number | null;
      };
      hourly?: {
        time?: string[];
        us_aqi?: Array<number | null>;
        pm2_5?: Array<number | null>;
        pm10?: Array<number | null>;
        nitrogen_dioxide?: Array<number | null>;
        ozone?: Array<number | null>;
      };
    }>(res);

    const currentAqi = finiteNonNeg(data?.current?.us_aqi);
    const currentPm25 = finiteNonNeg(data?.current?.pm2_5);

    if (currentAqi === undefined || currentPm25 === undefined) {
      throw new Error(
        language === 'hi'
          ? 'इस स्थान के लिए लाइव Open-Meteo रीडिंग अधूरी है। कृपया फिर कोशिश करें या अपना AQI स्वयं दर्ज करें।'
          : 'Live Open-Meteo readings were incomplete for this area. Please retry or enter your local AQI manually.'
      );
    }

    const currentPm10 = finiteNonNeg(data?.current?.pm10) ?? Number((currentPm25 * 1.4).toFixed(1));
    const times = data?.hourly?.time ?? [];
    const aqis = data?.hourly?.us_aqi ?? [];
    const pm25s = data?.hourly?.pm2_5 ?? [];
    const pm10s = data?.hourly?.pm10 ?? [];
    const no2s = data?.hourly?.nitrogen_dioxide ?? [];
    const ozones = data?.hourly?.ozone ?? [];

    // Find starting index close to current time reported by Open-Meteo
    const currentTimePrefix = (data?.current?.time ?? '').slice(0, 13);
    let startIdx = times.findIndex((t) => typeof t === 'string' && t.startsWith(currentTimePrefix));
    if (startIdx < 0) startIdx = 0;

    const hourly: HourlyForecastPoint[] = [];
    for (let i = startIdx; i < Math.min(startIdx + 24, times.length); i += 1) {
      const t = times[i];
      if (typeof t !== 'string') continue;
      const hAqi = finiteNonNeg(aqis[i]);
      const hPm25 = finiteNonNeg(pm25s[i]);
      // Skip forecast slots where Open-Meteo returned null for AQI so we never fabricate hourly values
      if (hAqi === undefined && hPm25 === undefined) continue;
      const hourLabel = t.slice(11, 16) || `${String(i % 24).padStart(2, '0')}:00`;
      hourly.push({
        time: t,
        hourLabel,
        usAqi: hAqi ?? currentAqi,
        pm25: hPm25 ?? currentPm25,
        pm10: finiteNonNeg(pm10s[i]) ?? currentPm10,
        no2: finiteNonNeg(no2s[i]),
        ozone: finiteNonNeg(ozones[i]),
      });
    }

    return {
      usAqi: currentAqi,
      europeanAqi: finiteNonNeg(data?.current?.european_aqi),
      pm25: currentPm25,
      pm10: currentPm10,
      no2: finiteNonNeg(data?.current?.nitrogen_dioxide),
      ozone: finiteNonNeg(data?.current?.ozone),
      hourly,
      source: 'Open-Meteo Air Quality API',
      fetchedAt: new Date().toISOString(),
      timezone: typeof data?.timezone === 'string' ? data.timezone : undefined,
    };
  } catch (err) {
    if (isRequestCancelled(err)) throw err;
    throw new Error(formatFriendlyApiError(err, 'aqi', language), { cause: err });
  }
}

export function createManualAirQuality(usAqi: number, pm25?: number): AirQualityData {
  // Support 0 up to 999 so severe North Indian smog spikes (>500) are represented honestly
  const safeAqi = Number.isFinite(usAqi) ? Math.max(0, Math.min(999, Math.round(usAqi))) : 0;
  const safePm25 =
    pm25 !== undefined && Number.isFinite(pm25) && pm25 >= 0
      ? Number(Math.min(1500, pm25).toFixed(1))
      : Number((safeAqi * 0.65).toFixed(1));

  return {
    usAqi: safeAqi,
    pm25: safePm25,
    pm10: Number((safePm25 * 1.45).toFixed(1)),
    hourly: [],
    source: 'Manual Entry',
    fetchedAt: new Date().toISOString(),
  };
}

export async function generateCleanBreathPlan(
  profile: UserProfile,
  airQuality: AirQualityData,
  language: Language,
  signal?: AbortSignal
): Promise<CleanBreathPlan> {
  try {
    const res = await fetchWithTimeout(
      '/api/plan',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, airQuality, language }),
      },
      65000,
      signal
    );

    const data = await parseJsonSafely<CleanBreathPlan & { error?: string; code?: string }>(res);
    if (!res.ok || !data) {
      throw new Error(data?.error || data?.code || `HTTP ${res.status}`);
    }
    return normalizeCleanBreathPlan(data, airQuality, language, data.generatedAt);
  } catch (err) {
    if (isRequestCancelled(err)) throw err;
    throw new Error(formatFriendlyApiError(err, 'plan', language), { cause: err });
  }
}

export async function sendChatMessage(
  message: string,
  history: ChatMessage[],
  profile: UserProfile,
  airQuality: AirQualityData | null,
  language: Language,
  signal?: AbortSignal
): Promise<{ reply: string; timestamp: string }> {
  try {
    const res = await fetchWithTimeout(
      '/api/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: sanitizeUserInput(message, 1000, true),
          history: history.slice(-8),
          profile,
          airQuality,
          language,
        }),
      },
      45000,
      signal
    );

    const data = await parseJsonSafely<{
      reply: string;
      timestamp: string;
      error?: string;
      code?: string;
    }>(res);
    if (!res.ok || !data?.reply) {
      throw new Error(data?.error || data?.code || `HTTP ${res.status}`);
    }
    return { reply: data.reply, timestamp: data.timestamp || new Date().toISOString() };
  } catch (err) {
    if (isRequestCancelled(err)) throw err;
    throw new Error(formatFriendlyApiError(err, 'chat', language), { cause: err });
  }
}

export async function generateCommunityPlan(
  audience: CommunityAudience,
  orgName: string,
  profile: UserProfile,
  airQuality: AirQualityData | null,
  language: Language,
  signal?: AbortSignal
): Promise<CommunityPlan> {
  try {
    const res = await fetchWithTimeout(
      '/api/community',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audience,
          orgName: sanitizeUserInput(orgName, 100),
          profile,
          airQuality,
          language,
        }),
      },
      55000,
      signal
    );

    const data = await parseJsonSafely<CommunityPlan & { error?: string; code?: string }>(res);
    if (!res.ok || !data) {
      throw new Error(data?.error || data?.code || `HTTP ${res.status}`);
    }
    return normalizeCommunityPlan(
      data,
      audience,
      sanitizeUserInput(orgName, 100) || profile.location.name,
      language,
      data.generatedAt
    );
  } catch (err) {
    if (isRequestCancelled(err)) throw err;
    throw new Error(formatFriendlyApiError(err, 'community', language), { cause: err });
  }
}
