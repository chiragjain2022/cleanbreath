import type {
  ActionItem,
  AirQualityData,
  CleanBreathPlan,
  HourlyForecastPoint,
  Language,
  LocationProfile,
  RiskLevel,
  UserProfile,
} from '../types';

export const AQI_THRESHOLDS = {
  goodMax: 50,
  moderateMax: 100,
  poorMax: 200,
  veryPoorMax: 300,
} as const;

export interface AqiSeverityMeta {
  level: RiskLevel;
  labelEn: string;
  labelHi: string;
  defaultVerdictEn: string;
  defaultVerdictHi: string;
  rangeLabel: string;
  gaugeColor: string;
  accentHex: string;
  textClass: string;
  surfaceTintClass: string;
  pageBgClass: string;
  isEmergency: boolean;
}

export function localizeRiskLevel(level: RiskLevel, lang: Language): string {
  if (lang !== 'hi') return level;
  switch (level) {
    case 'Good':
      return 'अच्छी हवा';
    case 'Moderate':
      return 'मध्यम';
    case 'Poor':
      return 'खराब';
    case 'Very Poor':
      return 'बहुत खराब';
    case 'Severe':
      return 'गंभीर स्मॉग';
    default:
      return level;
  }
}

export function localizeAirQualitySource(
  source: AirQualityData['source'],
  lang: Language
): string {
  if (source === 'Manual Entry') {
    return lang === 'hi' ? 'मैनुअल प्रविष्टि' : 'Manual Entry';
  }
  return lang === 'hi' ? 'Open-Meteo वायु गुणवत्ता API' : 'Open-Meteo Air Quality API';
}

export const DEFAULT_LOCATION: LocationProfile = {
  name: 'Delhi NCR',
  region: 'Delhi',
  country: 'India',
  latitude: 28.6139,
  longitude: 77.209,
  source: 'default',
};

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

export const PRESET_CITIES: LocationProfile[] = [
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

export function getAqiSeverity(aqi: number): AqiSeverityMeta {
  const safeAqi = Number.isFinite(aqi) ? Math.max(0, Math.round(aqi)) : 0;

  if (safeAqi <= AQI_THRESHOLDS.goodMax) {
    return {
      level: 'Good',
      labelEn: 'Good',
      labelHi: 'अच्छी हवा',
      defaultVerdictEn: 'Crisp, clean air — safe for outdoor play, walks, and fresh ventilation.',
      defaultVerdictHi: 'साफ और ताजी हवा — बाहर टहलने और खिड़कियां खोलने के लिए सुरक्षित।',
      rangeLabel: '0–50',
      gaugeColor: '#059669',
      accentHex: '#059669',
      textClass: 'text-emerald-700 dark:text-emerald-300',
      surfaceTintClass: 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200/70 dark:border-emerald-800/60',
      pageBgClass:
        'bg-emerald-50 dark:bg-slate-950 from-emerald-100 via-teal-50 to-slate-50 dark:from-slate-950 dark:via-emerald-950/80 dark:to-slate-950',
      isEmergency: false,
    };
  }
  if (safeAqi <= AQI_THRESHOLDS.moderateMax) {
    return {
      level: 'Moderate',
      labelEn: 'Moderate',
      labelHi: 'मध्यम',
      defaultVerdictEn: 'Acceptable air overall — sensitive groups should avoid heavy roadside traffic.',
      defaultVerdictHi: 'सामान्य रूप से ठीक हवा — संवेदनशील सदस्य व्यस्त सड़कों से बचें।',
      rangeLabel: '51–100',
      gaugeColor: '#d97706',
      accentHex: '#d97706',
      textClass: 'text-amber-800 dark:text-amber-300',
      surfaceTintClass: 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200/70 dark:border-amber-800/60',
      pageBgClass:
        'bg-amber-50 dark:bg-slate-950 from-amber-100/95 via-yellow-50/80 to-stone-100 dark:from-slate-950 dark:via-amber-950/75 dark:to-slate-950',
      isEmergency: false,
    };
  }
  if (safeAqi <= AQI_THRESHOLDS.poorMax) {
    return {
      level: 'Poor',
      labelEn: 'Poor',
      labelHi: 'खराब',
      defaultVerdictEn: 'Hazy air — limit prolonged outdoor exertion and wear an N95 on commutes.',
      defaultVerdictHi: 'धुंधली हवा — लंबे बाहरी व्यायाम कम करें और यात्रा में N95 पहनें।',
      rangeLabel: '101–200',
      gaugeColor: '#ea580c',
      accentHex: '#ea580c',
      textClass: 'text-orange-800 dark:text-orange-300',
      surfaceTintClass: 'bg-orange-50/80 dark:bg-orange-950/40 border-orange-200/70 dark:border-orange-800/60',
      pageBgClass:
        'bg-orange-50 dark:bg-slate-950 from-orange-100/95 via-amber-100/60 to-stone-100 dark:from-slate-950 dark:via-orange-950/75 dark:to-slate-950',
      isEmergency: false,
    };
  }
  if (safeAqi <= AQI_THRESHOLDS.veryPoorMax) {
    return {
      level: 'Very Poor',
      labelEn: 'Very Poor',
      labelHi: 'बहुत खराब',
      defaultVerdictEn: 'Heavy smog — keep children and elderly indoors and seal windows.',
      defaultVerdictHi: 'घना स्मॉग — बच्चों व बुजुर्गों को घर में रखें और खिड़कियां बंद रखें।',
      rangeLabel: '201–300',
      gaugeColor: '#dc2626',
      accentHex: '#dc2626',
      textClass: 'text-rose-800 dark:text-rose-300',
      surfaceTintClass: 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200/70 dark:border-rose-800/60',
      pageBgClass:
        'bg-rose-50 dark:bg-slate-950 from-rose-200/80 via-orange-100/60 to-stone-100 dark:from-slate-950 dark:via-rose-950/80 dark:to-slate-950',
      isEmergency: false,
    };
  }
  return {
    level: 'Severe',
    labelEn: 'Severe',
    labelHi: 'गंभीर स्मॉग',
    defaultVerdictEn: 'Hazardous smog emergency — stay indoors and wear fitted N95 if stepping out.',
    defaultVerdictHi: 'खतरनाक स्मॉग आपातकाल — घर के भीतर रहें और बाहर N95 मास्क पहनें।',
    rangeLabel: '301+',
    gaugeColor: '#991b1b',
    accentHex: '#b91c1c',
    textClass: 'text-red-900 dark:text-red-300',
    surfaceTintClass: 'bg-red-50/90 dark:bg-red-950/50 border-red-300/80 dark:border-red-800/70',
    pageBgClass:
      'bg-red-100 dark:bg-slate-950 from-red-200/90 via-rose-100/80 to-stone-200/80 dark:from-slate-950 dark:via-red-950/90 dark:to-slate-950',
    isEmergency: true,
  };
}

const EMERGENCY_PATTERNS: RegExp[] = [
  /breathing\s*difficult/i,
  /difficulty\s*breath/i,
  /hard\s*to\s*breathe/i,
  /can'?t\s*breathe/i,
  /shortness\s*of\s*breath/i,
  /struggling\s*to\s*breathe/i,
  /chest\s*pain/i,
  /chest\s*tight/i,
  /wheez(e|ing)/i,
  /asthma\s*attack/i,
  /blue\s*(lips|face|fingers)/i,
  /faint(ing|ed)?/i,
  /सांस\s*(लेने\s*में\s*)?(तकलीफ|दिक्कत|फूल)/i,
  /सीने\s*में\s*(दर्द|जकड़न)/i,
  /दम\s*घुट/i,
  /अस्थमा\s*(का\s*)?(दौरा|अटैक)/i,
];

export function detectEmergencySymptoms(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(text));
}

function parseHourFromLabel(label: string): number | null {
  const match = /^(\d{1,2}):\d{2}/.exec(label.trim());
  if (!match) return null;
  const h = Number(match[1]);
  return Number.isFinite(h) && h >= 0 && h <= 23 ? h : null;
}

function addHoursLabel(label: string, deltaHours: number): string {
  const h = parseHourFromLabel(label);
  if (h === null) return label;
  const next = (h + deltaHours + 24) % 24;
  return `${String(next).padStart(2, '0')}:00`;
}

/**
 * Finds the best (lowest rolling 3-hour average AQI, preferring realistic daytime hours 06:00–20:00)
 * and worst (highest rolling 3-hour average AQI) windows from a 24-hour forecast.
 */
export function findBestAndWorstWindows(hourly: HourlyForecastPoint[]): {
  bestWindow: string;
  worstWindow: string;
  minAqi: number;
  maxAqi: number;
  bestStartIdx: number;
  bestEndIdx: number;
} {
  if (!hourly || hourly.length === 0) {
    return {
      bestWindow: '14:00 – 16:00',
      worstWindow: '06:00 – 09:00',
      minAqi: 0,
      maxAqi: 0,
      bestStartIdx: -1,
      bestEndIdx: -1,
    };
  }

  let minAqi = hourly[0].usAqi;
  let maxAqi = hourly[0].usAqi;
  for (const pt of hourly) {
    if (pt.usAqi < minAqi) minAqi = pt.usAqi;
    if (pt.usAqi > maxAqi) maxAqi = pt.usAqi;
  }

  const windowSpan = Math.min(3, hourly.length);
  const maxStart = Math.max(0, hourly.length - windowSpan);

  // Build candidate rolling windows
  const windows: Array<{
    start: number;
    end: number;
    avgAqi: number;
    isDaytime: boolean;
  }> = [];

  for (let start = 0; start <= maxStart; start += 1) {
    const end = start + windowSpan - 1;
    let sum = 0;
    for (let i = start; i <= end; i += 1) {
      sum += hourly[i].usAqi;
    }
    const startHour = parseHourFromLabel(hourly[start].hourLabel);
    const isDaytime = startHour !== null && startHour >= 6 && startHour <= 19;
    windows.push({ start, end, avgAqi: sum / windowSpan, isDaytime });
  }

  const daytimeWindows = windows.filter((w) => w.isDaytime);
  const bestPool = daytimeWindows.length > 0 ? daytimeWindows : windows;

  let best = bestPool[0];
  for (const w of bestPool) {
    if (w.avgAqi < best.avgAqi) best = w;
  }

  let worst = windows[0];
  for (const w of windows) {
    if (w.avgAqi > worst.avgAqi) worst = w;
  }

  const formatRange = (startIdx: number, endIdx: number): string => {
    const startLabel = hourly[startIdx].hourLabel;
    const endLabel =
      endIdx > startIdx
        ? hourly[endIdx].hourLabel
        : addHoursLabel(startLabel, 2);
    return `${startLabel} – ${endLabel}`;
  };

  return {
    bestWindow: formatRange(best.start, best.end),
    worstWindow: formatRange(worst.start, worst.end),
    minAqi: Math.round(minAqi),
    maxAqi: Math.round(maxAqi),
    bestStartIdx: best.start,
    bestEndIdx: best.end,
  };
}

export function extractAllActions(plan: CleanBreathPlan | null): ActionItem[] {
  if (!plan) return [];
  const seen = new Set<string>();
  const combined: ActionItem[] = [];

  const pushItems = (items: ActionItem[] | undefined, category: ActionItem['category']) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item || !item.id || seen.has(item.id)) continue;
      seen.add(item.id);
      combined.push({ ...item, category });
    }
  };

  pushItems(plan.dailyRoutine?.morning, 'routine');
  pushItems(plan.dailyRoutine?.midday, 'routine');
  pushItems(plan.dailyRoutine?.evening, 'routine');
  pushItems(plan.indoorHacks?.free, 'indoor');
  pushItems(plan.indoorHacks?.under500, 'indoor');
  pushItems(plan.indoorHacks?.purifierOwners, 'indoor');
  pushItems(plan.sustainableSwaps, 'swap');
  for (const group of plan.memberAdvice ?? []) {
    pushItems(group.advice, 'member');
  }

  return combined;
}

export interface TrackerStats {
  completedCount: number;
  totalCount: number;
  exposureReducedPct: number;
  potentialExposureReducedPct: number;
  co2AvoidedKg: number;
  potentialCo2AvoidedKg: number;
  baselinePm25Exposure: number;
  currentPm25Exposure: number;
  potentialPm25Exposure: number;
}

/**
 * Computes realistic combined exposure reduction using multiplicative diminishing returns
 * capped at 75% (since real-world infiltration prevents 100% zero-exposure indoors).
 */
export function combineExposureReduction(percentages: number[]): number {
  let remainingFraction = 1;
  for (const pct of percentages) {
    const clamped = Math.max(0, Math.min(45, Number.isFinite(pct) ? pct : 0));
    // Apply conservative weighting so stacking multiple habits yields realistic protection
    remainingFraction *= 1 - (clamped / 100) * 0.55;
  }
  const combinedPct = (1 - remainingFraction) * 100;
  return Math.min(75, Math.round(combinedPct));
}

export function calculateTrackerStats(
  actions: ActionItem[],
  completedIds: string[],
  baselinePm25: number
): TrackerStats {
  const completedSet = new Set(completedIds);
  const completedActions = actions.filter((a) => completedSet.has(a.id));

  const exposureReducedPct = combineExposureReduction(
    completedActions.map((a) => a.estimatedExposureReductionPct)
  );
  const potentialExposureReducedPct = combineExposureReduction(
    actions.map((a) => a.estimatedExposureReductionPct)
  );

  const co2AvoidedKg = Number(
    completedActions
      .reduce((sum, a) => sum + Math.max(0, a.estimatedCo2SavedKg || 0), 0)
      .toFixed(2)
  );
  const potentialCo2AvoidedKg = Number(
    actions
      .reduce((sum, a) => sum + Math.max(0, a.estimatedCo2SavedKg || 0), 0)
      .toFixed(2)
  );

  const safeBaseline =
    Number.isFinite(baselinePm25) && baselinePm25 >= 0 ? Math.round(baselinePm25) : 80;
  // Never inflate clean-air days above ambient PM2.5; retain a realistic residual indoor floor on polluted days
  const residualFloor = Math.min(safeBaseline, 5);
  const currentPm25Exposure =
    safeBaseline === 0
      ? 0
      : Math.max(residualFloor, Math.round(safeBaseline * (1 - exposureReducedPct / 100)));
  const potentialPm25Exposure =
    safeBaseline === 0
      ? 0
      : Math.max(residualFloor, Math.round(safeBaseline * (1 - potentialExposureReducedPct / 100)));

  return {
    completedCount: completedActions.length,
    totalCount: actions.length,
    exposureReducedPct,
    potentialExposureReducedPct,
    co2AvoidedKg,
    potentialCo2AvoidedKg,
    baselinePm25Exposure: safeBaseline,
    currentPm25Exposure,
    potentialPm25Exposure,
  };
}

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function calculateStreak(
  history: Record<string, string[]>,
  todayKey: string
): number {
  let streak = 0;
  let cursor = todayKey;

  // If user hasn't logged today yet, check if yesterday keeps the streak alive
  if (!history[cursor] || history[cursor].length === 0) {
    cursor = shiftDateKey(todayKey, -1);
  }

  while (history[cursor] && history[cursor].length > 0 && streak < 365) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function getLast7Days(
  todayKey: string,
  history: Record<string, string[]>,
  lang: Language = 'en'
): { dateKey: string; dayShort: string; count: number; isToday: boolean }[] {
  const dayNames =
    lang === 'hi'
      ? ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const result = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const key = shiftDateKey(todayKey, offset);
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    result.push({
      dateKey: key,
      dayShort: dayNames[dt.getUTCDay()],
      count: history[key]?.length ?? 0,
      isToday: offset === 0,
    });
  }
  return result;
}

export function formatPlanAsText(
  plan: CleanBreathPlan,
  profile: UserProfile,
  aqi: AirQualityData,
  lang: Language
): string {
  const isHi = lang === 'hi';
  const severity = getAqiSeverity(aqi.usAqi);
  const riskLabel = isHi ? severity.labelHi : severity.labelEn;
  const sourceLabel = localizeAirQualitySource(aqi.source, lang);

  let updatedStr = new Date(aqi.fetchedAt).toLocaleString(isHi ? 'hi-IN' : undefined);
  if (aqi.timezone) {
    try {
      updatedStr = new Date(aqi.fetchedAt).toLocaleString(isHi ? 'hi-IN' : undefined, {
        timeZone: aqi.timezone,
      });
    } catch {
      // Fallback to browser timezone
    }
  }

  const header = isHi
    ? `CleanBreath दैनिक वायु गुणवत्ता योजना — ${profile.location.name}`
    : `CleanBreath Daily Air Quality Plan — ${profile.location.name}`;
  const aqiLine = `AQI: ${Math.round(aqi.usAqi)} (${riskLabel}) | PM2.5: ${aqi.pm25.toFixed(1)} µg/m³ | PM10: ${aqi.pm10.toFixed(1)} µg/m³`;
  const sourceLine = isHi
    ? `स्रोत: ${sourceLabel} (${updatedStr})`
    : `Source: ${sourceLabel} (${updatedStr})`;

  const lines: string[] = [
    header,
    aqiLine,
    sourceLine,
    '',
    isHi ? `सारांश: ${plan.todaySummary.headline}` : `Summary: ${plan.todaySummary.headline}`,
    plan.todaySummary.verdict,
    '',
    isHi
      ? `सबसे सुरक्षित बाहरी समय: ${plan.dailyRoutine.bestHours}`
      : `Best outdoor hours: ${plan.dailyRoutine.bestHours}`,
    isHi
      ? `बाहर जाने से बचें: ${plan.dailyRoutine.worstHours}`
      : `Avoid outdoors: ${plan.dailyRoutine.worstHours}`,
    '',
    isHi ? 'प्रमुख सुरक्षा कदम:' : 'Key Actions:',
  ];

  const all = extractAllActions(plan).slice(0, 8);
  for (const item of all) {
    lines.push(`• ${item.action} (${item.impact})`);
  }

  lines.push('');
  lines.push(
    isHi
      ? 'अस्वीकरण: यह चिकित्सा सलाह नहीं है; प्रभाव के आंकड़े वैज्ञानिक अनुमान हैं।'
      : 'Disclaimer: Not medical advice; impact figures are science-informed estimates.'
  );

  return lines.join('\n');
}
