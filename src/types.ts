export type Language = 'en' | 'hi';

export type TabId = 'plan' | 'impact' | 'chat' | 'tracker' | 'community' | 'about';

export type RiskLevel = 'Good' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe';

export type ImpactType = 'health' | 'emissions' | 'both';

export interface LocationProfile {
  name: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  source: 'geolocation' | 'search' | 'default';
}

export interface HouseholdProfile {
  adults: number;
  infantsToddlers: number; // 0-4 years
  children: number; // 5-12 years
  teens: number; // 13-17 years
  elderly: number; // 65+ years
  hasAsthmaOrLungHeart: boolean;
  hasPregnancy: boolean;
  hasPets: boolean;
}

export type CommuteMode =
  | 'car'
  | 'two_wheeler'
  | 'metro_bus'
  | 'walk_cycle'
  | 'wfh';

export type CookingFuel = 'lpg_png' | 'induction' | 'wood_biomass';

export type HeatingMethod =
  | 'none'
  | 'electric_oil'
  | 'ac_heat'
  | 'gas_kerosene'
  | 'wood_coal';

export type HomeType = 'apartment' | 'independent_house' | 'poorly_sealed';

export interface LifestyleProfile {
  commuteMode: CommuteMode;
  cookingFuel: CookingFuel;
  heatingMethod: HeatingMethod;
  homeType: HomeType;
  hasPurifier: boolean;
}

export interface UserProfile {
  location: LocationProfile;
  household: HouseholdProfile;
  lifestyle: LifestyleProfile;
}

export interface HourlyForecastPoint {
  time: string; // ISO string or HH:mm
  hourLabel: string;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2?: number;
  ozone?: number;
}

export interface AirQualityData {
  usAqi: number;
  europeanAqi?: number;
  pm25: number;
  pm10: number;
  no2?: number;
  ozone?: number;
  hourly: HourlyForecastPoint[];
  source: 'Open-Meteo Air Quality API' | 'Manual Entry';
  fetchedAt: string; // ISO timestamp
  timezone?: string;
}

export interface ActionItem {
  id: string;
  title: string;
  action: string;
  why: string;
  impact: string;
  impactType: ImpactType;
  estimatedExposureReductionPct: number;
  estimatedCo2SavedKg: number;
  category?: 'routine' | 'indoor' | 'swap' | 'member';
}

export interface MemberAdviceGroup {
  memberGroup: string;
  riskNote: string;
  advice: ActionItem[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface CleanBreathPlan {
  todaySummary: {
    headline: string;
    verdict: string;
    riskLevel: RiskLevel;
    keyTakeaway: string;
  };
  dailyRoutine: {
    bestHours: string;
    worstHours: string;
    morning: ActionItem[];
    midday: ActionItem[];
    evening: ActionItem[];
  };
  indoorHacks: {
    free: ActionItem[];
    under500: ActionItem[];
    purifierOwners: ActionItem[];
  };
  sustainableSwaps: ActionItem[];
  memberAdvice: MemberAdviceGroup[];
  localContext: {
    summary: string;
    causes: string[];
    advisoryNote: string;
    sources?: GroundingSource[];
    groundedWithSearch?: boolean;
  };
  generatedAt: string;
  language: Language;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  flaggedEmergency?: boolean;
}

export interface TrackerState {
  // dateKey (YYYY-MM-DD) -> array of completed ActionItem IDs
  history: Record<string, string[]>;
  // dateKey (YYYY-MM-DD) -> 0-100 estimated CleanBreath daily score
  dailyScores?: Record<string, number>;
}

export type CommunityAudience = 'rwa' | 'school' | 'neighbourhood';

export interface CommunityPillar {
  title: string;
  leadAction: string;
  howToStart: string;
  estimatedImpact: string;
  budgetLevel: string;
}

export interface CommunityPlan {
  title: string;
  subtitle: string;
  audience: CommunityAudience;
  locationName: string;
  currentAqiNote: string;
  pillars: CommunityPillar[];
  sevenDayRollout: string[];
  shareableNotice: string;
  generatedAt: string;
  language: Language;
}
