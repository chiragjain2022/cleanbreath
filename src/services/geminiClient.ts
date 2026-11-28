import { GoogleGenAI } from '@google/genai';
import type { Language } from '../types';

export const PRIMARY_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
export const GEMINI_TIMEOUT_MS = 55000;

export const CLEANBREATH_SYSTEM_PROMPT =
  'You are CleanBreath, an air-quality health and sustainability coach for Indian families during winter smog. Be warm, practical and specific. Prefer low-cost options first. Be honest about uncertainty and never claim exact health outcomes. Never diagnose. Always tailor advice to the household members and lifestyle given. Explain the direct impact of every action in one sentence using simple numbers or percentages labelled as estimates. CRITICAL SAFETY RULES: Never advise burning anything (including incense, dhoop, agarbatti, camphor, wood, coal, leaves, or garbage) and never recommend face masks for infants or children under 2 years old (suffocation hazard; advise keeping them in a clean indoor room instead).';

export interface MappedGeminiError {
  status: number;
  message: string;
  code: string;
  upstreamStatus?: number;
  detail?: string;
}

/**
 * Races an async operation against a strict deadline so hung provider calls
 * return a deterministic timeout error rather than stalling requests indefinitely.
 */
export async function withTimeout<T>(promise: Promise<T>, ms = GEMINI_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Creates a server-side GoogleGenAI client using GEMINI_API_KEY from the environment.
 * Throws GEMINI_API_KEY_MISSING when unset or still set to the placeholder value.
 */
export function getAiClient(env: Record<string, string | undefined> = process.env): GoogleGenAI {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Invokes a Gemini operation across primary and fallback models with bounded retries
 * for transient 500/503 errors and failover on 404/429/503 responses.
 */
export async function callWithFallback<T>(
  runner: (model: string) => Promise<T>,
  maxRetries = 1,
  retryDelayMs = 900
): Promise<T> {
  const runWithRetry = async (model: string, retries: number): Promise<T> => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await runner(model);
      } catch (err: unknown) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        const retryable = status === 503 || status === 500;
        if (!retryable || attempt === retries) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
      }
    }
    throw lastError;
  };

  const candidates = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown;
  for (const model of candidates) {
    try {
      return await runWithRetry(model, maxRetries);
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const msg = err instanceof Error ? err.message : String(err);
      const shouldFailover =
        status === 404 ||
        status === 429 ||
        status === 503 ||
        msg.includes('NOT_FOUND') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE');
      if (!shouldFailover) {
        throw err;
      }
    }
  }
  throw lastError;
}

/**
 * Redacts potential API keys from upstream error messages and translates
 * provider failures into localized, user-friendly HTTP error payloads.
 */
export function mapGeminiError(err: unknown, language: Language = 'en'): MappedGeminiError {
  const isHi = language === 'hi';
  const raw = err instanceof Error ? err.message : String(err);
  const upstreamStatus = (err as { status?: number })?.status;
  const safeDetail = raw.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]').slice(0, 240);

  if (raw === 'CONTENT_BLOCKED') {
    return {
      status: 422,
      code: 'CONTENT_BLOCKED',
      message: isHi
        ? 'सुरक्षा नीति के कारण यह उत्तर रोका गया। कृपया अपना प्रश्न वायु गुणवत्ता या घरेलू सुरक्षा के संदर्भ में दोबारा लिखें।'
        : 'That response was filtered for safety. Please rephrase your question around air quality or household smog protection.',
    };
  }
  if (raw === 'GEMINI_TIMEOUT') {
    return {
      status: 504,
      code: 'TIMEOUT',
      message: isHi
        ? 'AI प्रतिक्रिया में उम्मीद से अधिक समय लग गया। कृपया कुछ सेकंड बाद फिर प्रयास करें।'
        : 'The AI service took too long to respond. Please try again in a moment.',
    };
  }
  if (raw === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      code: 'API_KEY_MISSING',
      message: isHi
        ? 'Gemini API कुंजी अभी कॉन्फ़िगर नहीं है। कृपया AI Studio में Settings > Secrets जांचें।'
        : 'Gemini API key is not configured yet. Please check Settings > Secrets in AI Studio.',
    };
  }
  if (
    upstreamStatus === 403 ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('403')
  ) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      upstreamStatus,
      detail: safeDetail,
      message: isHi
        ? 'Gemini API एक्सेस अस्वीकार किया गया। कृपया Settings > Secrets में अपनी API कुंजी जांचें।'
        : 'Gemini API access was rejected. Please verify your API key in Settings > Secrets.',
    };
  }
  if (upstreamStatus === 429 || raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      upstreamStatus,
      detail: safeDetail,
      message: isHi
        ? 'अभी Gemini API की कोटा सीमा पूरी हो गई है। कृपया थोड़ी देर बाद फिर प्रयास करें या Settings > Secrets में बिलिंग-सक्षम API कुंजी चुनें।'
        : 'Gemini API quota limit reached. Please retry in a moment or select a billing-enabled API key in Settings > Secrets for higher quota.',
    };
  }
  return {
    status: 500,
    code: 'GEMINI_ERROR',
    upstreamStatus,
    detail: safeDetail,
    message: isHi
      ? 'अभी आपका वायु गुणवत्ता उत्तर तैयार नहीं हो सका। कृपया फिर से प्रयास करें।'
      : 'Could not generate your air quality response right now. Please try again.',
  };
}
