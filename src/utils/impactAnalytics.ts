import type {
  AirQualityData,
  Language,
  TrackerState,
  UserProfile,
} from '../types';
import { getLast7Days, type TrackerStats } from './airQuality';

export type ExposureSourceKey = 'outdoor' | 'traffic' | 'cooking' | 'heating';

export interface ExposureSourceSlice {
  key: ExposureSourceKey;
  label: string;
  percentage: number;
  estimatedPm25: number;
  color: string;
  driverNote: string;
}

export interface ExposureComparisonBar {
  id: 'without' | 'current' | 'withPlan';
  label: string;
  pm25: number;
  reductionPct: number;
  color: string;
}

export interface CommunityMultiplierEstimate {
  families: number;
  basis: 'today' | 'fullPlan';
  dailyCo2Kg: number;
  monthlyCo2Kg: number;
  dailyPm25Kg: number;
  monthlyPm25Kg: number;
  perFamilyCo2Kg: number;
  perFamilyExposureDropPct: number;
  perFamilyPm25SavedUg: number;
}

export interface WeeklyScorePoint {
  dateKey: string;
  dayShort: string;
  score: number;
  actionsCount: number;
  isToday: boolean;
}

export const COMMUNITY_PM25_G_PER_KG_CO2 = 0.85;
export const COMMUNITY_DUST_NO_BURN_G_PER_FAMILY_DAY = 0.12;
export const WINTER_MONTH_DAYS = 30;

/**
 * Estimates the proportional split of today's likely PM2.5 exposure across
 * outdoor air infiltration, traffic commute, cooking, and winter heating.
 * Percentages always sum to 100.
 */
export function calculateExposureSources(
  profile: UserProfile,
  airQuality: AirQualityData | null,
  language: Language = 'en'
): ExposureSourceSlice[] {
  const pm25 = Number.isFinite(airQuality?.pm25)
    ? Math.max(0, Number(airQuality?.pm25))
    : 90;
  const ambientFactor = Math.min(1.6, Math.max(0.65, Math.max(12, pm25) / 95));

  // 1. Outdoor air baseline (ambient infiltration + outdoor errands)
  const homeInfiltrationMultiplier =
    profile.lifestyle.homeType === 'poorly_sealed'
      ? 1.35
      : profile.lifestyle.homeType === 'independent_house'
        ? 1.1
        : 0.92;
  const purifierFactor = profile.lifestyle.hasPurifier ? 0.7 : 1.0;
  const outdoorWeight = 42 * ambientFactor * homeInfiltrationMultiplier * purifierFactor;

  // 2. Traffic commute exposure
  const commuteBase: Record<UserProfile['lifestyle']['commuteMode'], number> = {
    two_wheeler: 34,
    walk_cycle: 30,
    metro_bus: 20,
    car: 16,
    wfh: 6,
  };
  const trafficWeight = commuteBase[profile.lifestyle.commuteMode] * (0.85 + 0.25 * ambientFactor);

  // 3. Cooking particulate load
  const cookingBase: Record<UserProfile['lifestyle']['cookingFuel'], number> = {
    wood_biomass: 46,
    lpg_png: 16,
    induction: 6,
  };
  const cookingWeight = cookingBase[profile.lifestyle.cookingFuel];

  // 4. Winter heating emissions
  const heatingBase: Record<UserProfile['lifestyle']['heatingMethod'], number> = {
    wood_coal: 42,
    gas_kerosene: 24,
    electric_oil: 5,
    ac_heat: 4,
    none: 3,
  };
  const heatingWeight = heatingBase[profile.lifestyle.heatingMethod];

  const rawItems: {
    key: ExposureSourceKey;
    weight: number;
    color: string;
    labelEn: string;
    labelHi: string;
    noteEn: string;
    noteHi: string;
  }[] = [
    {
      key: 'outdoor',
      weight: outdoorWeight,
      color: '#0284c7',
      labelEn: 'Outdoor Air',
      labelHi: 'बाहरी हवा',
      noteEn: profile.lifestyle.hasPurifier
        ? 'Ambient smog infiltration (partially buffered by HEPA purifier)'
        : 'Ambient winter smog entering indoors & outdoor errands',
      noteHi: profile.lifestyle.hasPurifier
        ? 'बाहरी स्मॉग का प्रवेश (HEPA प्यूरीफायर से आंशिक सुरक्षा)'
        : 'घर में प्रवेश करने वाला बाहरी स्मॉग और बाहर बिताया समय',
    },
    {
      key: 'traffic',
      weight: trafficWeight,
      color: '#ea580c',
      labelEn: 'Traffic',
      labelHi: 'यातायात',
      noteEn:
        profile.lifestyle.commuteMode === 'wfh'
          ? 'Low commute exposure (working from home)'
          : 'Roadside exhaust & resuspended dust during daily commute',
      noteHi:
        profile.lifestyle.commuteMode === 'wfh'
          ? 'घर से काम करने के कारण यात्रा धुआं कम'
          : 'दैनिक यात्रा के दौरान वाहनों का धुआं और सड़क की धूल',
    },
    {
      key: 'cooking',
      weight: cookingWeight,
      color: '#d97706',
      labelEn: 'Cooking',
      labelHi: 'खाना पकाना',
      noteEn:
        profile.lifestyle.cookingFuel === 'wood_biomass'
          ? 'High indoor smoke from solid biomass/wood fuel'
          : profile.lifestyle.cookingFuel === 'induction'
            ? 'Low combustion emissions; mainly frying/tadka fumes'
            : 'LPG/PNG combustion plus kitchen frying aerosols',
      noteHi:
        profile.lifestyle.cookingFuel === 'wood_biomass'
          ? 'लकड़ी/बायोमास ईंधन से घर के अंदर अधिक धुआं'
          : profile.lifestyle.cookingFuel === 'induction'
            ? 'कम उत्सर्जन; मुख्य रूप से तड़का/तलने की भाप'
            : 'एलपीजी/पीएनजी दहन और रसोई में तलने का धुआं',
    },
    {
      key: 'heating',
      weight: heatingWeight,
      color: '#7c3aed',
      labelEn: 'Heating',
      labelHi: 'हीटिंग',
      noteEn:
        profile.lifestyle.heatingMethod === 'wood_coal'
          ? 'Significant indoor smoke from wood/coal/angithi heating'
          : profile.lifestyle.heatingMethod === 'gas_kerosene'
            ? 'Indoor combustion byproducts from gas/kerosene heater'
            : 'Minimal direct heating particulates (electric / none)',
      noteHi:
        profile.lifestyle.heatingMethod === 'wood_coal'
          ? 'लकड़ी/कोयला/अंगीठी से घर में भारी धुआं'
          : profile.lifestyle.heatingMethod === 'gas_kerosene'
            ? 'गैस/केरोसिन हीटर से घरेलू दहन कण'
            : 'न्यूनतम सीधी हीटिंग धूल (इलेक्ट्रिक / कोई हीटर नहीं)',
    },
  ];

  const totalWeight = rawItems.reduce((sum, item) => sum + item.weight, 0) || 1;
  const exactPcts = rawItems.map((item) => (item.weight / totalWeight) * 100);
  const roundedPcts = exactPcts.map((p) => Math.max(1, Math.round(p)));
  const sumRounded = roundedPcts.reduce((sum, p) => sum + p, 0);

  // Adjust largest slice so slices sum cleanly to exactly 100%
  if (sumRounded !== 100) {
    let maxIdx = 0;
    for (let i = 1; i < roundedPcts.length; i += 1) {
      if (roundedPcts[i] > roundedPcts[maxIdx]) maxIdx = i;
    }
    roundedPcts[maxIdx] = Math.max(1, roundedPcts[maxIdx] + (100 - sumRounded));
  }

  return rawItems.map((item, idx) => ({
    key: item.key,
    label: language === 'hi' ? item.labelHi : item.labelEn,
    percentage: roundedPcts[idx],
    estimatedPm25: pm25 === 0 ? 0 : Math.max(0, Math.round((pm25 * roundedPcts[idx]) / 100)),
    color: item.color,
    driverNote: language === 'hi' ? item.noteHi : item.noteEn,
  }));
}

/**
 * Builds Recharts bar chart series comparing estimated daily PM2.5 exposure
 * without the plan, with actions completed today, and with the full plan.
 */
export function buildExposureComparisonData(
  stats: TrackerStats,
  baselinePm25: number,
  language: Language = 'en'
): ExposureComparisonBar[] {
  const safeBaseline =
    stats.totalCount > 0
      ? stats.baselinePm25Exposure
      : Number.isFinite(baselinePm25)
        ? Math.max(0, Math.round(baselinePm25))
        : 90;

  const currentPm25 =
    stats.totalCount > 0 ? stats.currentPm25Exposure : safeBaseline;
  const currentDrop = stats.totalCount > 0 ? stats.exposureReducedPct : 0;

  // If plan hasn't finished generating yet, show conservative 45% modeled target
  const fullPlanDrop =
    stats.totalCount > 0 && stats.potentialExposureReducedPct > 0
      ? stats.potentialExposureReducedPct
      : 45;
  const fullPlanPm25 =
    stats.totalCount > 0 && stats.potentialExposureReducedPct > 0
      ? stats.potentialPm25Exposure
      : Math.max(0, Math.round(safeBaseline * (1 - fullPlanDrop / 100)));

  return [
    {
      id: 'without',
      label: language === 'hi' ? 'योजना के बिना' : 'Without Plan',
      pm25: safeBaseline,
      reductionPct: 0,
      color: '#e11d48',
    },
    {
      id: 'current',
      label: language === 'hi' ? 'आज के प्रयास' : 'Your Actions',
      pm25: currentPm25,
      reductionPct: currentDrop,
      color: currentDrop > 0 ? '#0d9488' : '#d97706',
    },
    {
      id: 'withPlan',
      label: language === 'hi' ? 'पूर्ण योजना के साथ' : 'With Full Plan',
      pm25: fullPlanPm25,
      reductionPct: fullPlanDrop,
      color: '#059669',
    },
  ];
}

/**
 * Conservative per-family daily CO2 fallback when a plan is still loading,
 * derived strictly from the household's commute, cooking, and heating profile.
 */
export function estimateBaselineSwapCo2Kg(profile: UserProfile): number {
  const commuteCo2: Record<UserProfile['lifestyle']['commuteMode'], number> = {
    car: 2.2,
    two_wheeler: 1.1,
    metro_bus: 0.4,
    walk_cycle: 0.2,
    wfh: 0.2,
  };
  const cookingCo2: Record<UserProfile['lifestyle']['cookingFuel'], number> = {
    wood_biomass: 2.5,
    lpg_png: 0.5,
    induction: 0.2,
  };
  const heatingCo2: Record<UserProfile['lifestyle']['heatingMethod'], number> = {
    wood_coal: 2.4,
    gas_kerosene: 1.2,
    electric_oil: 0.4,
    ac_heat: 0.4,
    none: 0.1,
  };
  return Number(
    (
      commuteCo2[profile.lifestyle.commuteMode] +
      cookingCo2[profile.lifestyle.cookingFuel] +
      heatingCo2[profile.lifestyle.heatingMethod]
    ).toFixed(2)
  );
}

/**
 * Scales household impact to N families (default 100) for both daily and 30-day
 * winter horizons using transparent, conservative emission factors.
 */
export function calculateCommunityMultiplier(
  stats: TrackerStats,
  profile: UserProfile,
  baselinePm25: number,
  basis: 'today' | 'fullPlan' = 'fullPlan',
  families = 100
): CommunityMultiplierEstimate {
  const safeBaseline = Number.isFinite(baselinePm25) ? Math.max(0, Math.round(baselinePm25)) : 90;
  const useToday = basis === 'today' && stats.completedCount > 0;

  const perFamilyCo2Kg = useToday
    ? stats.co2AvoidedKg
    : stats.potentialCo2AvoidedKg > 0
      ? stats.potentialCo2AvoidedKg
      : estimateBaselineSwapCo2Kg(profile);

  const perFamilyExposureDropPct = useToday
    ? stats.exposureReducedPct
    : stats.potentialExposureReducedPct > 0
      ? stats.potentialExposureReducedPct
      : 45;

  const perFamilyPm25SavedUg = Math.round((safeBaseline * perFamilyExposureDropPct) / 100);

  // Direct tailpipe/fuel combustion PM2.5 avoided + dust/no-burning habit bonus (in grams/day)
  const hasActivity = perFamilyCo2Kg > 0 || perFamilyExposureDropPct > 0;
  const perFamilyPm25GramsDay = hasActivity
    ? perFamilyCo2Kg * COMMUNITY_PM25_G_PER_KG_CO2 +
      (perFamilyExposureDropPct / 100) * COMMUNITY_DUST_NO_BURN_G_PER_FAMILY_DAY
    : 0;

  const dailyCo2Kg = Number((perFamilyCo2Kg * families).toFixed(1));
  const monthlyCo2Kg = Number((dailyCo2Kg * WINTER_MONTH_DAYS).toFixed(0));
  const dailyPm25Kg = Number(((perFamilyPm25GramsDay * families) / 1000).toFixed(3));
  const monthlyPm25Kg = Number((dailyPm25Kg * WINTER_MONTH_DAYS).toFixed(2));

  return {
    families,
    basis: useToday ? 'today' : 'fullPlan',
    dailyCo2Kg,
    monthlyCo2Kg,
    dailyPm25Kg,
    monthlyPm25Kg,
    perFamilyCo2Kg: Number(perFamilyCo2Kg.toFixed(2)),
    perFamilyExposureDropPct,
    perFamilyPm25SavedUg,
  };
}

/**
 * Computes a 0–100 daily CleanBreath Score combining personal PM2.5 exposure
 * reduction (up to 75 pts) and low-emission CO2 savings (up to 25 pts).
 */
export function computeDailyScore(exposureReducedPct: number, co2AvoidedKg: number): number {
  const safeExposure = Math.max(0, Math.min(75, Number.isFinite(exposureReducedPct) ? exposureReducedPct : 0));
  const safeCo2 = Math.max(0, Number.isFinite(co2AvoidedKg) ? co2AvoidedKg : 0);
  const co2Points = Math.min(25, safeCo2 * 6);
  return Math.min(100, Math.round(safeExposure + co2Points));
}

/**
 * Builds the 7-day weekly CleanBreath Score line-chart series from localStorage
 * TrackerState (`dailyScores` when recorded, or derived from historical completed count).
 */
export function buildWeeklyScoreSeries(
  todayKey: string,
  trackerState: TrackerState,
  liveTodayScore?: number,
  language: Language = 'en'
): WeeklyScorePoint[] {
  const last7 = getLast7Days(todayKey, trackerState.history, language);
  const storedScores = trackerState.dailyScores ?? {};

  return last7.map((day) => {
    let score: number;
    if (day.isToday && typeof liveTodayScore === 'number' && Number.isFinite(liveTodayScore)) {
      score = Math.max(0, Math.min(100, Math.round(liveTodayScore)));
    } else if (typeof storedScores[day.dateKey] === 'number' && Number.isFinite(storedScores[day.dateKey])) {
      score = Math.max(0, Math.min(100, Math.round(storedScores[day.dateKey])));
    } else {
      score = Math.min(100, day.count * 12);
    }

    return {
      dateKey: day.dateKey,
      dayShort: day.dayShort,
      score,
      actionsCount: day.count,
      isToday: day.isToday,
    };
  });
}
