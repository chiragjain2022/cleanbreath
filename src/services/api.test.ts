import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  createManualAirQuality,
  fetchLiveAirQuality,
  generateCleanBreathPlan,
  generateCommunityPlan,
  isRequestCancelled,
  reverseLookupCity,
  searchCities,
  sendChatMessage,
} from './api';
import { DEMO_PROFILE } from '../utils/airQuality';

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api service (mocked fetch)', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('fetchLiveAirQuality parses valid Open-Meteo data and skips null hourly slots', async () => {
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        timezone: 'Asia/Kolkata',
        current: {
          time: '2026-11-28T07:00',
          us_aqi: 268,
          european_aqi: 112,
          pm2_5: 158.4,
          pm10: 215.2,
          nitrogen_dioxide: 42.1,
          ozone: 31.0,
        },
        hourly: {
          time: ['2026-11-28T07:00', '2026-11-28T08:00', '2026-11-28T09:00'],
          us_aqi: [268, null, 220],
          pm2_5: [158.4, null, 122.0],
          pm10: [215.2, null, 180.0],
          nitrogen_dioxide: [42.1, null, 35.0],
          ozone: [31.0, null, 40.0],
        },
      })
    );

    const data = await fetchLiveAirQuality(28.6139, 77.209, 'en');
    expect(data.usAqi).toBe(268);
    expect(data.pm25).toBe(158.4);
    expect(data.source).toBe('Open-Meteo Air Quality API');
    expect(data.hourly).toHaveLength(2);
    expect(data.hourly[0].hourLabel).toBe('07:00');
    expect(data.hourly[1].hourLabel).toBe('09:00');
  });

  it('fetchLiveAirQuality rejects missing/null current fields, HTTP 429, HTTP 500, and AbortError timeout', async () => {
    // Incomplete fields
    fetchMock.mockResolvedValueOnce(mockJsonResponse({ current: { us_aqi: null, pm2_5: null } }));
    await expect(fetchLiveAirQuality(28.6, 77.2, 'en')).rejects.toThrow(/incomplete/i);

    // HTTP 429
    fetchMock.mockResolvedValueOnce(mockJsonResponse({}, 429));
    await expect(fetchLiveAirQuality(28.6, 77.2, 'en')).rejects.toThrow(/rate-limited|retry/i);

    // HTTP 500
    fetchMock.mockResolvedValueOnce(mockJsonResponse({}, 500));
    await expect(fetchLiveAirQuality(28.6, 77.2, 'en')).rejects.toThrow(/manual/i);

    // External AbortSignal cancellation
    const controller = new AbortController();
    controller.abort();
    await expect(fetchLiveAirQuality(28.6, 77.2, 'en', controller.signal)).rejects.toSatisfy(
      (err: unknown) => isRequestCancelled(err)
    );
  });

  it('searchCities sanitizes query, skips <2 chars, and returns normalized locations', async () => {
    expect(await searchCities('a', 'en')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        results: [
          { name: 'Jaipur', admin1: 'Rajasthan', country: 'India', latitude: 26.91, longitude: 75.78 },
          { name: 'Invalid', latitude: Number.NaN, longitude: 75.78 },
        ],
      })
    );

    const results = await searchCities('Jaipur', 'en');
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('Jaipur');
    expect(results[0].source).toBe('search');
  });

  it('reverseLookupCity resolves city name or falls back to coordinates when blocked', async () => {
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ address: { city: 'Noida', state: 'Uttar Pradesh', country: 'India' } })
    );
    const resolved = await reverseLookupCity(28.5355, 77.391);
    expect(resolved.name).toBe('Noida');

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const fallback = await reverseLookupCity(28.5355, 77.391);
    expect(fallback.name).toContain('28.54');
  });

  it('createManualAirQuality clamps bounds (0-999) and derives PM2.5/PM10 safely', () => {
    const manual = createManualAirQuality(520);
    expect(manual.usAqi).toBe(520);
    expect(manual.source).toBe('Manual Entry');
    expect(manual.pm25).toBeGreaterThan(0);

    expect(createManualAirQuality(-10).usAqi).toBe(0);
    expect(createManualAirQuality(2000).usAqi).toBe(999);
    expect(createManualAirQuality(Number.NaN).usAqi).toBe(0);
  });

  it('generateCleanBreathPlan handles success, 429 quota error, and timeout error', async () => {
    const aqi = createManualAirQuality(315, 210);
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        todaySummary: { headline: 'Stay indoors', verdict: 'Severe smog', riskLevel: 'Severe' },
        dailyRoutine: { bestHours: '14:00 - 16:00', worstHours: '06:00 - 09:00', morning: [] },
      })
    );
    const plan = await generateCleanBreathPlan(DEMO_PROFILE, aqi, 'en');
    expect(plan.todaySummary.riskLevel).toBe('Severe');

    fetchMock.mockResolvedValueOnce(mockJsonResponse({ code: 'RATE_LIMITED', error: '429 quota' }, 429));
    await expect(generateCleanBreathPlan(DEMO_PROFILE, aqi, 'en')).rejects.toThrow(/quota/i);

    const abortErr = new Error('The operation timed out');
    abortErr.name = 'AbortError';
    fetchMock.mockRejectedValueOnce(abortErr);
    await expect(generateCleanBreathPlan(DEMO_PROFILE, aqi, 'en')).rejects.toThrow(/timed out/i);
  });

  it('sendChatMessage and generateCommunityPlan handle success and error responses', async () => {
    const aqi = createManualAirQuality(220, 130);

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ reply: 'Use a fitted N95 mask outdoors.', timestamp: '2026-11-28T07:00:00Z' })
    );
    const chat = await sendChatMessage('Should I wear a mask?', [], DEMO_PROFILE, aqi, 'en');
    expect(chat.reply).toContain('N95');

    fetchMock.mockResolvedValueOnce(mockJsonResponse({ error: 'CONTENT_BLOCKED' }, 422));
    await expect(sendChatMessage('bad', [], DEMO_PROFILE, aqi, 'en')).rejects.toThrow(/filtered/i);

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        title: 'RWA Clean-Air Action Plan',
        summary: 'Zero leaf burning',
        steps: [],
        shareableNotice: 'Please avoid open burning.',
      })
    );
    const comm = await generateCommunityPlan('rwa', 'Green Park RWA', DEMO_PROFILE, aqi, 'en');
    expect(comm.title).toContain('RWA');
  });
});
