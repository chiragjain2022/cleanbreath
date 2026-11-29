/** Supported UI and AI response languages. */
export type Language = 'en' | 'hi';

/** Primary navigation tabs available inside the main application shell. */
export type TabId = 'plan' | 'impact' | 'chat' | 'tracker' | 'community' | 'about';

/** Standardised five-band air quality severity scale. */
export type RiskLevel = 'Good' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe';

/** Classification of whether an action primarily protects health, cuts emissions, or both. */
export type ImpactType = 'health' | 'emissions' | 'both';

/** Geographic location chosen by the household via geolocation, search, or default fallback. */
export interface LocationProfile {
  name: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  source: 'geolocation' | 'search' | 'default';
}

/** Household composition and respiratory vulnerability flags. */
export interface HouseholdProfile {
  adults: number;
  /** Children aged 0–4 years. */
  infantsToddlers: number;
  /** Children aged 5–12 years. */
  children: number;
  /** Teenagers aged 13–17 years. */
  teens: number;
  /** Seniors aged 65+ years. */
  elderly: number;
  hasAsthmaOrLungHeart: boolean;
  hasPregnancy: boolean;
  hasPets: boolean;
}

/** Daily primary commute mode used to estimate traffic exposure and emission swaps. */
export type CommuteMode = 'car' | 'two_wheeler' | 'metro_bus' | 'walk_cycle' | 'wfh';

/** Primary household cooking fuel type. */
export type CookingFuel = 'lpg_png' | 'induction' | 'wood_biomass';

/** Primary winter heating method used inside the home. */
export type HeatingMethod =
  | 'none'
  | 'electric_oil'
  | 'ac_heat'
  | 'gas_kerosene'
  | 'wood_coal';

/** Building envelope / ventilation seal quality. */
export type HomeType = 'apartment' | 'independent_house' | 'poorly_sealed';

/** Household lifestyle and indoor air equipment characteristics. */
export interface LifestyleProfile {
  commuteMode: CommuteMode;
  cookingFuel: CookingFuel;
  heatingMethod: HeatingMethod;
  homeType: HomeType;
  hasPurifier: boolean;
}

/** Complete personalised household profile persisted in browser storage. */
export interface UserProfile {
  location: LocationProfile;
  household: HouseholdProfile;
  lifestyle: LifestyleProfile;
}
