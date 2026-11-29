/**
 * @fileoverview Air quality and geocoding service communicating with Open-Meteo
 * and OpenStreetMap Nominatim over HTTPS, with Zod runtime payload validation.
 */

import {
  API_TIMEOUTS_MS,
  AQI_THRESHOLDS,
  EXTERNAL_API_URLS,
  INPUT_LIMITS,
} from '@/constants';
import type {
  AirQualityData,
  HourlyForecastPoint,
  Language,
  LocationProfile,
} from '@/types';
import { formatFriendlyApiError } from '@/utils/errorMessages';
import { ApiError, ValidationError } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { sanitizeUserInput } from '@/utils/planSanitizer';
import {
  nominatimReverseSchema,
  type OpenMeteoAirQualityPayload,
  openMeteoAirQualitySchema,
  openMeteoGeocodingItemSchema,
  openMeteoGeocodingSchema,
} from '@/utils/schemas';

import { fetchWithTimeout, isRequestCancelled, parseJsonSafely } from '../httpClient';

function toFiniteNonNegative(value: unknown): number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue >= 0 ? numericValue : undefined;
}

function buildHourlyForecast(
  payload: OpenMeteoAirQualityPayload,
  currentAqi: number,
  currentPm25: number,
  currentPm10: number
): HourlyForecastPoint[] {
  const timestamps = payload.hourly?.time ?? [];
  const hourlyAqis = payload.hourly?.us_aqi ?? [];
  const hourlyPm25 = payload.hourly?.pm2_5 ?? [];
  const hourlyPm10 = payload.hourly?.pm10 ?? [];
  const hourlyNo2 = payload.hourly?.nitrogen_dioxide ?? [];
  const hourlyOzone = payload.hourly?.ozone ?? [];

  const forecastPoints: HourlyForecastPoint[] = [];
  const maxSlots = Math.min(24, timestamps.length);

  for (let slotIndex = 0; slotIndex < maxSlots; slotIndex += 1) {
    const timestamp = timestamps[slotIndex];
    if (typeof timestamp !== 'string') {
      continue;
    }
    const slotAqi = toFiniteNonNegative(hourlyAqis[slotIndex]);
    const slotPm25 = toFiniteNonNegative(hourlyPm25[slotIndex]);
    // Skip slots where Open-Meteo returned null so we never fabricate hourly readings.
    if (slotAqi === undefined && slotPm25 === undefined) {
      continue;
    }
    const hourLabel = timestamp.slice(11, 16) || `${String(slotIndex % 24).padStart(2, '0')}:00`;
    forecastPoints.push({
      time: timestamp,
      hourLabel,
      usAqi: slotAqi ?? currentAqi,
      pm25: slotPm25 ?? currentPm25,
      pm10: toFiniteNonNegative(hourlyPm10[slotIndex]) ?? currentPm10,
      no2: toFiniteNonNegative(hourlyNo2[slotIndex]),
      ozone: toFiniteNonNegative(hourlyOzone[slotIndex]),
    });
  }

  return forecastPoints;
}

/**
 * Searches matching cities via Open-Meteo Geocoding API.
 *
 * @param query - User-typed city or locality query string.
 * @param language - UI language used for localized error messages.
 * @param signal - Optional `AbortSignal` to cancel superseded queries.
 * @returns Normalized list of candidate `LocationProfile` entries.
 */
export async function searchCities(
  query: string,
  language: Language = 'en',
  signal?: AbortSignal
): Promise<LocationProfile[]> {
  const sanitizedQuery = sanitizeUserInput(query, INPUT_LIMITS.citySearch);
  if (sanitizedQuery.length < 2) {
    return [];
  }

  const endpoint = `${EXTERNAL_API_URLS.openMeteoGeocoding}?name=${encodeURIComponent(
    sanitizedQuery
  )}&count=6&language=en&format=json`;

  try {
    const response = await fetchWithTimeout(
      endpoint,
      {},
      API_TIMEOUTS_MS.OPEN_METEO_GEOCODING,
      signal
    );
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, response.status);
    }

    const rawPayload = await parseJsonSafely(response);
    const parsed = openMeteoGeocodingSchema.safeParse(rawPayload);
    if (!parsed.success) {
      logger.warn('airQualityService', 'Geocoding response failed schema validation');
      return [];
    }

    const locations: LocationProfile[] = [];
    for (const rawEntry of parsed.data.results ?? []) {
      const item = openMeteoGeocodingItemSchema.safeParse(rawEntry);
      if (!item.success) {
        continue;
      }
      locations.push({
        name: sanitizeUserInput(item.data.name, INPUT_LIMITS.citySearch),
        region: item.data.admin1 ? sanitizeUserInput(item.data.admin1, 60) : undefined,
        country: item.data.country ? sanitizeUserInput(item.data.country, 60) : undefined,
        latitude: item.data.latitude,
        longitude: item.data.longitude,
        source: 'search',
      });
    }
    return locations;
  } catch (caughtError: unknown) {
    if (isRequestCancelled(caughtError)) {
      throw caughtError;
    }
    throw new ApiError(
      formatFriendlyApiError(caughtError, 'search', language),
      502,
      'API_ERROR',
      caughtError
    );
  }
}

/**
 * Resolves GPS coordinates into a human-readable city profile via Nominatim.
 * Gracefully falls back to formatted coordinates if reverse geocoding is unavailable.
 *
 * @param latitude - WGS84 latitude in decimal degrees.
 * @param longitude - WGS84 longitude in decimal degrees.
 * @param signal - Optional `AbortSignal`.
 * @returns Resolved `LocationProfile`.
 */
export async function reverseLookupCity(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<LocationProfile> {
  try {
    const endpoint = `${EXTERNAL_API_URLS.nominatimReverse}?format=json&lat=${latitude}&lon=${longitude}&zoom=10`;
    const response = await fetchWithTimeout(
      endpoint,
      { headers: { Accept: 'application/json' } },
      API_TIMEOUTS_MS.NOMINATIM_REVERSE,
      signal
    );

    if (response.ok) {
      const rawPayload = await parseJsonSafely(response);
      const parsed = nominatimReverseSchema.safeParse(rawPayload);
      if (parsed.success && parsed.data.address) {
        const address = parsed.data.address;
        const resolvedName = sanitizeUserInput(
          address.city ||
            address.town ||
            address.suburb ||
            address.state_district ||
            'Your Location',
          INPUT_LIMITS.citySearch
        );
        return {
          name: resolvedName || 'Your Location',
          region: address.state ? sanitizeUserInput(address.state, 60) : undefined,
          country: address.country ? sanitizeUserInput(address.country, 60) : undefined,
          latitude,
          longitude,
          source: 'geolocation',
        };
      }
    }
  } catch (caughtError: unknown) {
    if (isRequestCancelled(caughtError)) {
      throw caughtError;
    }
    logger.warn('airQualityService', 'Reverse geocoding unavailable, using coordinate label', {
      reason: caughtError instanceof Error ? caughtError.message : String(caughtError),
    });
  }

  return {
    name: `Location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`,
    latitude,
    longitude,
    source: 'geolocation',
  };
}

/**
 * Fetches live hyperlocal AQI, pollutant concentrations, and 24-hour forecast from Open-Meteo.
 *
 * @param latitude - WGS84 latitude.
 * @param longitude - WGS84 longitude.
 * @param language - UI language for friendly error messages.
 * @param signal - Optional `AbortSignal`.
 * @returns Validated `AirQualityData` snapshot.
 */
export async function fetchLiveAirQuality(
  latitude: number,
  longitude: number,
  language: Language = 'en',
  signal?: AbortSignal
): Promise<AirQualityData> {
  const endpoint = `${EXTERNAL_API_URLS.openMeteoAirQuality}?latitude=${encodeURIComponent(
    latitude.toFixed(4)
  )}&longitude=${encodeURIComponent(
    longitude.toFixed(4)
  )}&current=us_aqi,european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&forecast_days=2&timezone=auto`;

  try {
    const response = await fetchWithTimeout(
      endpoint,
      {},
      API_TIMEOUTS_MS.OPEN_METEO_AIR_QUALITY,
      signal
    );
    if (!response.ok) {
      throw new ApiError(`Open-Meteo returned HTTP ${response.status}`, response.status);
    }

    const rawPayload = await parseJsonSafely(response);
    const parsed = openMeteoAirQualitySchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new ValidationError('Open-Meteo payload failed validation', 'airQuality');
    }

    const currentAqi = toFiniteNonNegative(parsed.data.current?.us_aqi);
    const currentPm25 = toFiniteNonNegative(parsed.data.current?.pm2_5);

    if (currentAqi === undefined || currentPm25 === undefined) {
      throw new ValidationError(
        language === 'hi'
          ? 'इस स्थान के लिए लाइव Open-Meteo रीडिंग अधूरी है। कृपया फिर कोशिश करें या अपना AQI स्वयं दर्ज करें।'
          : 'Live Open-Meteo readings were incomplete for this area. Please retry or enter your local AQI manually.',
        'current'
      );
    }

    const currentPm10 =
      toFiniteNonNegative(parsed.data.current?.pm10) ?? Number((currentPm25 * 1.4).toFixed(1));

    return {
      usAqi: currentAqi,
      europeanAqi: toFiniteNonNegative(parsed.data.current?.european_aqi),
      pm25: currentPm25,
      pm10: currentPm10,
      no2: toFiniteNonNegative(parsed.data.current?.nitrogen_dioxide),
      ozone: toFiniteNonNegative(parsed.data.current?.ozone),
      hourly: buildHourlyForecast(parsed.data, currentAqi, currentPm25, currentPm10),
      source: 'Open-Meteo Air Quality API',
      fetchedAt: new Date().toISOString(),
      timezone: parsed.data.timezone,
    };
  } catch (caughtError: unknown) {
    if (isRequestCancelled(caughtError)) {
      throw caughtError;
    }
    throw new ApiError(
      formatFriendlyApiError(caughtError, 'aqi', language),
      502,
      'API_ERROR',
      caughtError
    );
  }
}

/**
 * Constructs a bounded `AirQualityData` record from manual user AQI/PM2.5 input.
 *
 * @param usAqi - Manually entered US AQI value (clamped to `0..999`).
 * @param pm25 - Optional PM2.5 reading in µg/m³ (estimated proportionally when omitted).
 * @returns Normalized manual `AirQualityData` snapshot.
 */
export function createManualAirQuality(usAqi: number, pm25?: number): AirQualityData {
  const safeAqi = Number.isFinite(usAqi)
    ? Math.max(0, Math.min(AQI_THRESHOLDS.MANUAL_MAX, Math.round(usAqi)))
    : 0;
  const safePm25 =
    pm25 !== undefined && Number.isFinite(pm25) && pm25 >= 0
      ? Number(Math.min(INPUT_LIMITS.pm25Max, pm25).toFixed(1))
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
