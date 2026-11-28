import type {
  ActionItem,
  AirQualityData,
  CleanBreathPlan,
  CommunityAudience,
  CommunityPillar,
  CommunityPlan,
  GroundingSource,
  ImpactType,
  Language,
  MemberAdviceGroup,
} from '../types';
import { findBestAndWorstWindows, getAqiSeverity } from './airQuality.ts';
import { isSafeHttpUrl } from './grounding.ts';

const BLOCKED_FINISH_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'PROHIBITED_CONTENT',
  'BLOCKLIST',
  'SPII',
  'IMAGE_SAFETY',
]);

function stripControlChars(input: string, allowNewlines: boolean): string {
  let result = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isLineBreak = code === 9 || code === 10 || code === 13;
    if (code < 32 || code === 127) {
      if (allowNewlines && isLineBreak) {
        result += input[i];
      } else if (!allowNewlines) {
        result += ' ';
      }
    } else {
      result += input[i];
    }
  }
  return result;
}

/**
 * Strips control characters and enforces a strict max length on untrusted user strings.
 */
export function sanitizeUserInput(
  raw: unknown,
  maxLength = 500,
  allowNewlines = false
): string {
  if (typeof raw !== 'string') return '';
  const withoutControl = stripControlChars(raw, allowNewlines);
  const normalized = allowNewlines
    ? withoutControl.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim()
    : withoutControl.replace(/\s+/g, ' ').trim();
  return normalized.slice(0, maxLength);
}

/**
 * Checks whether a Gemini response was blocked by safety or policy filters.
 */
export function isBlockedGeminiResponse(response: unknown): boolean {
  if (!response || typeof response !== 'object') return false;
  const resp = response as {
    promptFeedback?: { blockReason?: string };
    candidates?: Array<{ finishReason?: string }>;
  };
  if (resp.promptFeedback?.blockReason) return true;
  const finishReason = resp.candidates?.[0]?.finishReason;
  if (finishReason && BLOCKED_FINISH_REASONS.has(finishReason)) {
    return true;
  }
  return false;
}

/**
 * Parses JSON defensively, stripping markdown code fences or surrounding prose if present.
 */
export function parseJsonLenient(rawText: string): Record<string, unknown> | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParse = (candidate: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(trimmed);
  if (direct) return direct;

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return tryParse(trimmed.slice(firstBrace, lastBrace + 1));
  }
  return null;
}

function asNonEmptyString(val: unknown, fallback: string, maxLen = 600): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = sanitizeUserInput(val, maxLen, true);
  return cleaned.length > 0 ? cleaned : fallback;
}

function asFiniteNumber(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function normalizeImpactType(val: unknown): ImpactType {
  if (val === 'health' || val === 'emissions' || val === 'both') return val;
  return 'health';
}

export function normalizeActionItem(
  raw: unknown,
  fallbackId: string,
  language: Language,
  category?: ActionItem['category']
): ActionItem {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const isHi = language === 'hi';

  const idRaw = typeof obj.id === 'string' ? obj.id.trim().replace(/[^a-zA-Z0-9_-]+/g, '-') : '';
  const id = idRaw.length >= 2 ? idRaw.slice(0, 64) : fallbackId;

  const title = asNonEmptyString(
    obj.title,
    isHi ? 'दैनिक सुरक्षा उपाय' : 'Daily protective action',
    120
  );
  const action = asNonEmptyString(
    obj.action,
    isHi
      ? 'अधिक स्मॉग के समय खिड़कियां बंद रखें और बाहर निकलते समय सही फिटिंग वाला N95 मास्क पहनें।'
      : 'Keep windows closed during peak smog hours and wear a fitted N95 mask if stepping outdoors.',
    360
  );
  const why = asNonEmptyString(
    obj.why,
    isHi
      ? 'इससे घर के अंदर आने वाले सूक्ष्म PM2.5 कणों की मात्रा कम करने में मदद मिलती है।'
      : 'Helps reduce the concentration of fine PM2.5 particles inhaled during high-smog hours.',
    320
  );
  const impact = asNonEmptyString(
    obj.impact,
    isHi
      ? 'अनुमानित रूप से दैनिक PM2.5 संपर्क में ~10–20% कमी करने में मददगार।'
      : 'Estimated to reduce daily PM2.5 exposure by ~10–20%.',
    240
  );

  return {
    id,
    title,
    action,
    why,
    impact,
    impactType: normalizeImpactType(obj.impactType),
    estimatedExposureReductionPct: Math.round(
      asFiniteNumber(obj.estimatedExposureReductionPct, 10, 0, 40)
    ),
    estimatedCo2SavedKg: Number(asFiniteNumber(obj.estimatedCo2SavedKg, 0, 0, 5).toFixed(2)),
    ...(category ? { category } : {}),
  };
}

function normalizeActionList(
  rawList: unknown,
  prefix: string,
  language: Language,
  category: ActionItem['category']
): ActionItem[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const items: ActionItem[] = [];
  rawList.forEach((entry, idx) => {
    const normalized = normalizeActionItem(entry, `${prefix}-${idx + 1}`, language, category);
    let uniqueId = normalized.id;
    let suffix = 2;
    while (seen.has(uniqueId)) {
      uniqueId = `${normalized.id}-${suffix}`;
      suffix += 1;
    }
    seen.add(uniqueId);
    items.push({ ...normalized, id: uniqueId });
  });
  return items;
}

function normalizeSources(rawSources: unknown): GroundingSource[] {
  if (!Array.isArray(rawSources)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const item of rawSources) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const uri = typeof rec.uri === 'string' ? rec.uri.trim() : '';
    if (!isSafeHttpUrl(uri) || seen.has(uri)) continue;
    seen.add(uri);
    const title = asNonEmptyString(rec.title, uri, 160);
    sources.push({ title, uri });
    if (sources.length >= 6) break;
  }
  return sources;
}

/**
 * Validates and normalizes a CleanBreathPlan object on both server and client
 * so malformed or partial AI JSON never renders "undefined" or crashes the UI.
 */
export function normalizeCleanBreathPlan(
  raw: unknown,
  airQuality: AirQualityData,
  language: Language,
  generatedAt = new Date().toISOString()
): CleanBreathPlan {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const isHi = language === 'hi';
  const severity = getAqiSeverity(airQuality.usAqi);
  const windows = findBestAndWorstWindows(airQuality.hourly ?? []);

  const rawSummary =
    obj.todaySummary && typeof obj.todaySummary === 'object'
      ? (obj.todaySummary as Record<string, unknown>)
      : {};
  const rawRoutine =
    obj.dailyRoutine && typeof obj.dailyRoutine === 'object'
      ? (obj.dailyRoutine as Record<string, unknown>)
      : {};
  const rawIndoor =
    obj.indoorHacks && typeof obj.indoorHacks === 'object'
      ? (obj.indoorHacks as Record<string, unknown>)
      : {};
  const rawLocal =
    obj.localContext && typeof obj.localContext === 'object'
      ? (obj.localContext as Record<string, unknown>)
      : {};

  const memberAdvice: MemberAdviceGroup[] = Array.isArray(obj.memberAdvice)
    ? obj.memberAdvice
        .filter((g) => g && typeof g === 'object')
        .map((g, idx) => {
          const rec = g as Record<string, unknown>;
          return {
            memberGroup: asNonEmptyString(
              rec.memberGroup,
              isHi ? `परिवार समूह ${idx + 1}` : `Household Group ${idx + 1}`,
              80
            ),
            riskNote: asNonEmptyString(
              rec.riskNote,
              isHi
                ? 'उच्च PM2.5 स्तर पर अतिरिक्त सावधानी और शांत इनडोर दिनचर्या मददगार रहती है।'
                : 'Extra indoor protection and calmer routines help reduce fine-particle exposure.',
              260
            ),
            advice: normalizeActionList(rec.advice, `member-${idx + 1}`, language, 'member'),
          };
        })
        .filter((g) => g.advice.length > 0)
    : [];

  const causes = Array.isArray(rawLocal.causes)
    ? rawLocal.causes
        .map((c) => sanitizeUserInput(c, 90))
        .filter((c) => c.length > 0)
        .slice(0, 6)
    : [];

  return {
    todaySummary: {
      headline: asNonEmptyString(
        rawSummary.headline,
        isHi
          ? `आज की वायु गुणवत्ता: ${severity.labelHi} (AQI ${Math.round(airQuality.usAqi)})`
          : `Today's air quality: ${severity.labelEn} (AQI ${Math.round(airQuality.usAqi)})`,
        180
      ),
      verdict: asNonEmptyString(
        rawSummary.verdict,
        isHi ? severity.defaultVerdictHi : severity.defaultVerdictEn,
        320
      ),
      // Always enforce threshold consistency with measured AQI
      riskLevel: severity.level,
      keyTakeaway: asNonEmptyString(
        rawSummary.keyTakeaway,
        isHi ? severity.defaultVerdictHi : severity.defaultVerdictEn,
        280
      ),
    },
    dailyRoutine: {
      bestHours: asNonEmptyString(rawRoutine.bestHours, windows.bestWindow, 80),
      worstHours: asNonEmptyString(rawRoutine.worstHours, windows.worstWindow, 80),
      morning: normalizeActionList(rawRoutine.morning, 'morning', language, 'routine'),
      midday: normalizeActionList(rawRoutine.midday, 'midday', language, 'routine'),
      evening: normalizeActionList(rawRoutine.evening, 'evening', language, 'routine'),
    },
    indoorHacks: {
      free: normalizeActionList(rawIndoor.free, 'indoor-free', language, 'indoor'),
      under500: normalizeActionList(rawIndoor.under500, 'indoor-budget', language, 'indoor'),
      purifierOwners: normalizeActionList(
        rawIndoor.purifierOwners,
        'indoor-purifier',
        language,
        'indoor'
      ),
    },
    sustainableSwaps: normalizeActionList(obj.sustainableSwaps, 'swap', language, 'swap'),
    memberAdvice,
    localContext: {
      summary: asNonEmptyString(
        rawLocal.summary,
        isHi
          ? 'सर्दियों में ठंडी हवा के कारण प्रदूषक जमीन के पास जमा हो सकते हैं।'
          : 'Cooler winter air and temperature inversions often trap local emissions near ground level.',
        500
      ),
      causes:
        causes.length > 0
          ? causes
          : isHi
            ? ['यातायात उत्सर्जन', 'सर्दियों का तापमान व्युत्क्रमण', 'स्थानीय धूल']
            : ['Traffic exhaust', 'Winter temperature inversion', 'Road and construction dust'],
      advisoryNote: asNonEmptyString(
        rawLocal.advisoryNote,
        isHi
          ? 'ताज़ा आधिकारिक निर्देशों के लिए स्थानीय CPCB / राज्य प्रदूषण नियंत्रण बोर्ड बुलेटिन देखें।'
          : 'Check your local CPCB or state pollution control board bulletin for any official municipal curbs today.',
        500
      ),
      sources: normalizeSources(rawLocal.sources),
      groundedWithSearch: Boolean(rawLocal.groundedWithSearch),
    },
    generatedAt: typeof obj.generatedAt === 'string' && obj.generatedAt ? obj.generatedAt : generatedAt,
    language,
  };
}

/**
 * Validates and normalizes a CommunityPlan response with safe defaults.
 */
export function normalizeCommunityPlan(
  raw: unknown,
  audience: CommunityAudience,
  locationName: string,
  language: Language,
  generatedAt = new Date().toISOString()
): CommunityPlan {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const isHi = language === 'hi';
  const safeLocation = sanitizeUserInput(locationName, 100) || 'Delhi NCR';

  const pillars: CommunityPillar[] = Array.isArray(obj.pillars)
    ? obj.pillars
        .filter((p) => p && typeof p === 'object')
        .map((p, idx) => {
          const rec = p as Record<string, unknown>;
          return {
            title: asNonEmptyString(
              rec.title,
              isHi ? `समुदाय स्तंभ ${idx + 1}` : `Community Pillar ${idx + 1}`,
              120
            ),
            leadAction: asNonEmptyString(
              rec.leadAction,
              isHi
                ? 'गंभीर स्मॉग के दौरान साझा स्वच्छ-वायु नियम लागू करें।'
                : 'Coordinate shared clean-air protections during peak winter smog hours.',
              320
            ),
            howToStart: asNonEmptyString(
              rec.howToStart,
              isHi
                ? 'समिति या व्हाट्सएप समूह में एक स्वयंसेवक को आज शुरुआत की जिम्मेदारी दें।'
                : 'Assign one volunteer coordinator in your resident or parent group to start today.',
              320
            ),
            estimatedImpact: asNonEmptyString(
              rec.estimatedImpact,
              isHi
                ? 'अनुमानित रूप से स्थानीय धूल और धुएं के संपर्क में कमी लाता है।'
                : 'Estimated to noticeably lower local smoke and fine-dust exposure.',
              220
            ),
            budgetLevel: asNonEmptyString(
              rec.budgetLevel,
              isHi ? 'कम खर्च / निःशुल्क' : 'Low-cost / Free',
              60
            ),
          };
        })
        .slice(0, 6)
    : [];

  const sevenDayRollout = Array.isArray(obj.sevenDayRollout)
    ? obj.sevenDayRollout
        .map((step) => sanitizeUserInput(step, 260))
        .filter((step) => step.length > 0)
        .slice(0, 7)
    : [];

  return {
    title: asNonEmptyString(
      obj.title,
      isHi ? `${safeLocation} स्वच्छ वायु कार्य योजना` : `${safeLocation} Clean Air Action Plan`,
      140
    ),
    subtitle: asNonEmptyString(
      obj.subtitle,
      isHi
        ? 'सर्दियों के स्मॉग में समुदाय के लिए व्यावहारिक सुरक्षा कदम'
        : 'Practical winter smog protection steps for your community',
      240
    ),
    audience,
    locationName: safeLocation,
    currentAqiNote: asNonEmptyString(
      obj.currentAqiNote,
      isHi
        ? 'मौसमी सर्दी के स्मॉग को ध्यान में रखते हुए तैयार।'
        : 'Prepared for seasonal winter smog conditions.',
      240
    ),
    pillars,
    sevenDayRollout,
    shareableNotice: asNonEmptyString(
      obj.shareableNotice,
      isHi
        ? `${safeLocation} के सभी निवासियों से अनुरोध है कि स्मॉग के समय कचरा/पत्तियां न जलाएं, वाहन आइडलिंग बंद करें और बुजुर्गों व बच्चों का ध्यान रखें।`
        : `Dear ${safeLocation} residents, let's protect our shared air this winter: please avoid burning dry leaves or waste, turn off idling engines at the gate, and check on elderly neighbours.`,
      1200
    ),
    generatedAt: typeof obj.generatedAt === 'string' && obj.generatedAt ? obj.generatedAt : generatedAt,
    language,
  };
}

const HEALTH_TOPIC_PATTERN =
  /\b(cough|wheez|breath|chest|asthma|copd|heart|symptom|sick|fever|throat|eye|headache|toddler|baby|infant|child|kid|elderly|senior|pregnan|doctor|medicine|inhaler|mask)\b|(खांसी|सांस|सीने|अस्थमा|लक्षण|बुखार|गला|आंख|बच्च|शिशु|बुजुर्ग|गर्भवती|डॉक्टर|दवा|इनहेलर|मास्क)/i;

const ALREADY_HAS_DOCTOR_LINE =
  /(see a doctor if|consult a doctor|seek (immediate )?medical|डॉक्टर को (कब )?दिखाएं|तुरंत चिकित्सा)/i;

/**
 * Guarantees a clear non-diagnostic safety line whenever a user asks a health,
 * symptom, child, elderly, asthma, or pregnancy question in chat.
 */
export function ensureChatSafetyLine(
  reply: string,
  userQuestion: string,
  language: Language
): string {
  const cleaned = sanitizeUserInput(reply, 3000, true);
  if (!cleaned) return cleaned;
  if (!HEALTH_TOPIC_PATTERN.test(userQuestion)) return cleaned;
  if (ALREADY_HAS_DOCTOR_LINE.test(cleaned)) return cleaned;

  const safetyLine =
    language === 'hi'
      ? 'डॉक्टर को कब दिखाएं: यदि सांस लेने में तकलीफ, सीने में दर्द या जकड़न, घरघराहट, लगातार बुखार, या लक्षण बढ़ते दिखें तो तुरंत डॉक्टर से संपर्क करें (आपातकाल में 112)।'
      : 'See a doctor if anyone develops laboured breathing, wheezing, chest pain or tightness, persistent fever, blue lips, or worsening symptoms (call 112 in India for emergencies).';

  return `${cleaned}\n\n${safetyLine}`;
}
