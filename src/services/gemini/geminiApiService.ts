/**
 * @fileoverview Frontend client service for CleanBreath backend Gemini proxy routes
 * (`/api/plan`, `/api/chat`, and `/api/community`), with runtime payload validation.
 */

import { API_TIMEOUTS_MS, INPUT_LIMITS } from '@/constants';
import type {
  AirQualityData,
  ChatMessage,
  CleanBreathPlan,
  CommunityAudience,
  CommunityPlan,
  Language,
  UserProfile,
} from '@/types';
import { formatFriendlyApiError } from '@/utils/errorMessages';
import { ApiError } from '@/utils/errors';
import {
  normalizeCleanBreathPlan,
  normalizeCommunityPlan,
  sanitizeUserInput,
} from '@/utils/planSanitizer';
import { chatApiResponseSchema, isPlainRecord } from '@/utils/schemas';

import { fetchWithTimeout, isRequestCancelled, parseJsonSafely } from '../httpClient';

function extractServerErrorMessage(payload: unknown, fallbackStatus: number): string {
  if (isPlainRecord(payload)) {
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error;
    }
    if (typeof payload.code === 'string' && payload.code.trim()) {
      return payload.code;
    }
  }
  return `HTTP ${fallbackStatus}`;
}

/**
 * Requests a personalised daily smog action plan from `/api/plan`.
 *
 * @param profile - Saved household profile.
 * @param airQuality - Live or manually entered AQI snapshot.
 * @param language - Requested response language.
 * @param signal - Optional `AbortSignal`.
 * @returns Validated, normalized `CleanBreathPlan`.
 */
export async function generateCleanBreathPlan(
  profile: UserProfile,
  airQuality: AirQualityData,
  language: Language,
  signal?: AbortSignal
): Promise<CleanBreathPlan> {
  try {
    const response = await fetchWithTimeout(
      '/api/plan',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, airQuality, language }),
      },
      API_TIMEOUTS_MS.PLAN_GENERATION,
      signal
    );

    const payload = await parseJsonSafely(response);
    if (!response.ok || !isPlainRecord(payload)) {
      throw new ApiError(extractServerErrorMessage(payload, response.status), response.status);
    }

    const generatedAt = typeof payload.generatedAt === 'string' ? payload.generatedAt : undefined;
    return normalizeCleanBreathPlan(payload, airQuality, language, generatedAt);
  } catch (caughtError: unknown) {
    if (isRequestCancelled(caughtError)) {
      throw caughtError;
    }
    throw new ApiError(
      formatFriendlyApiError(caughtError, 'plan', language),
      502,
      'API_ERROR',
      caughtError
    );
  }
}

/**
 * Sends a grounded follow-up question to `/api/chat`.
 *
 * @param message - Raw user prompt (sanitized and length-bounded before transmission).
 * @param history - Recent chat history (last 8 messages sent for grounding).
 * @param profile - Saved household profile.
 * @param airQuality - Current air quality snapshot if available.
 * @param language - Active UI language.
 * @param signal - Optional `AbortSignal`.
 * @returns Assistant reply text and ISO timestamp.
 */
export async function sendChatMessage(
  message: string,
  history: ChatMessage[],
  profile: UserProfile,
  airQuality: AirQualityData | null,
  language: Language,
  signal?: AbortSignal
): Promise<{ reply: string; timestamp: string }> {
  try {
    const response = await fetchWithTimeout(
      '/api/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: sanitizeUserInput(message, INPUT_LIMITS.chatMessage, true),
          history: history.slice(-8),
          profile,
          airQuality,
          language,
        }),
      },
      API_TIMEOUTS_MS.CHAT_RESPONSE,
      signal
    );

    const payload = await parseJsonSafely(response);
    const parsed = chatApiResponseSchema.safeParse(payload);
    if (!response.ok || !parsed.success) {
      throw new ApiError(extractServerErrorMessage(payload, response.status), response.status);
    }

    const timestamp =
      isPlainRecord(payload) && typeof payload.timestamp === 'string'
        ? payload.timestamp
        : new Date().toISOString();

    return { reply: parsed.data.reply, timestamp };
  } catch (caughtError: unknown) {
    if (isRequestCancelled(caughtError)) {
      throw caughtError;
    }
    throw new ApiError(
      formatFriendlyApiError(caughtError, 'chat', language),
      502,
      'API_ERROR',
      caughtError
    );
  }
}

/**
 * Requests a shareable neighbourhood, RWA, or school action brief from `/api/community`.
 *
 * @param audience - Target organiser category.
 * @param orgName - Optional society, school, or neighbourhood name.
 * @param profile - Saved household profile for local grounding.
 * @param airQuality - Current air quality snapshot if available.
 * @param language - Requested output language.
 * @param signal - Optional `AbortSignal`.
 * @returns Validated, normalized `CommunityPlan`.
 */
export async function generateCommunityPlan(
  audience: CommunityAudience,
  orgName: string,
  profile: UserProfile,
  airQuality: AirQualityData | null,
  language: Language,
  signal?: AbortSignal
): Promise<CommunityPlan> {
  const sanitizedOrgName = sanitizeUserInput(orgName, INPUT_LIMITS.orgName);

  try {
    const response = await fetchWithTimeout(
      '/api/community',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audience,
          orgName: sanitizedOrgName,
          profile,
          airQuality,
          language,
        }),
      },
      API_TIMEOUTS_MS.COMMUNITY_GENERATION,
      signal
    );

    const payload = await parseJsonSafely(response);
    if (!response.ok || !isPlainRecord(payload)) {
      throw new ApiError(extractServerErrorMessage(payload, response.status), response.status);
    }

    const generatedAt = typeof payload.generatedAt === 'string' ? payload.generatedAt : undefined;
    return normalizeCommunityPlan(
      payload,
      audience,
      sanitizedOrgName || profile.location.name,
      language,
      generatedAt
    );
  } catch (caughtError: unknown) {
    if (isRequestCancelled(caughtError)) {
      throw caughtError;
    }
    throw new ApiError(
      formatFriendlyApiError(caughtError, 'community', language),
      502,
      'API_ERROR',
      caughtError
    );
  }
}
