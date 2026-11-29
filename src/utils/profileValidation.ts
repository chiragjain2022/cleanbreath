import { INPUT_LIMITS } from '../constants';
import type { HouseholdProfile, Language, LocationProfile, UserProfile } from '../types';

export interface ProfileValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Safely coerces an unknown member count to a finite non-negative integer
 * clamped to the configured household limit.
 */
export function normalizeMemberCount(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(INPUT_LIMITS.householdMemberMax, Math.floor(num));
}

/**
 * Computes the total number of people in a household profile, guarding against
 * invalid/NaN values so zero-member profiles are reliably detected.
 */
export function countHouseholdMembers(household: Partial<HouseholdProfile> | null | undefined): number {
  if (!household || typeof household !== 'object') return 0;
  return (
    normalizeMemberCount(household.adults) +
    normalizeMemberCount(household.infantsToddlers) +
    normalizeMemberCount(household.children) +
    normalizeMemberCount(household.teens) +
    normalizeMemberCount(household.elderly)
  );
}

/**
 * Validates a location object (non-empty city name and valid WGS84 coordinates).
 */
export function validateLocation(
  location: Partial<LocationProfile> | null | undefined,
  language: Language = 'en'
): ProfileValidationResult {
  const errors: string[] = [];
  if (!location || typeof location !== 'object') {
    return {
      valid: false,
      errors: [
        language === 'hi'
          ? 'कृपया आगे बढ़ने के लिए अपना शहर या क्षेत्र चुनें।'
          : 'Please select a city or location to continue.',
      ],
    };
  }

  const name = typeof location.name === 'string' ? location.name.trim() : '';
  if (!name) {
    errors.push(
      language === 'hi' ? 'शहर का नाम आवश्यक है।' : 'Location name is required.'
    );
  }

  const lat = Number(location.latitude);
  const lon = Number(location.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    errors.push(
      language === 'hi' ? 'अमान्य अक्षांश (latitude) मान।' : 'Invalid latitude coordinate.'
    );
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    errors.push(
      language === 'hi' ? 'अमान्य देशांतर (longitude) मान।' : 'Invalid longitude coordinate.'
    );
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a household profile. Allows zero adults or zero children as long as
 * at least one person lives in the household and no counts are negative or NaN.
 */
export function validateHousehold(
  household: Partial<HouseholdProfile> | null | undefined,
  language: Language = 'en'
): ProfileValidationResult {
  const errors: string[] = [];
  if (!household || typeof household !== 'object') {
    return {
      valid: false,
      errors: [
        language === 'hi'
          ? 'कृपया कम से कम 1 पारिवारिक सदस्य जोड़ें।'
          : 'Please include at least 1 household member.',
      ],
    };
  }

  const numericFields: Array<keyof Pick<HouseholdProfile, 'adults' | 'infantsToddlers' | 'children' | 'teens' | 'elderly'>> = [
    'adults',
    'infantsToddlers',
    'children',
    'teens',
    'elderly',
  ];

  for (const field of numericFields) {
    const raw = household[field];
    if (raw !== undefined && (!Number.isFinite(raw) || raw < 0)) {
      errors.push(
        language === 'hi'
          ? 'सदस्यों की संख्या शून्य या उससे अधिक होनी चाहिए।'
          : 'Household member counts must be zero or greater.'
      );
      break;
    }
  }

  if (countHouseholdMembers(household) < 1) {
    errors.push(
      language === 'hi'
        ? 'आगे बढ़ने के लिए कृपया परिवार में कम से कम 1 सदस्य चुनें।'
        : 'Please include at least 1 household member to continue.'
    );
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a complete UserProfile before saving or sending to CleanBreath APIs.
 */
export function validateProfile(
  profile: Partial<UserProfile> | null | undefined,
  language: Language = 'en'
): ProfileValidationResult {
  if (!profile || typeof profile !== 'object') {
    return {
      valid: false,
      errors: [
        language === 'hi' ? 'प्रोफ़ाइल जानकारी अधूरी है।' : 'Profile information is incomplete.',
      ],
    };
  }

  const locCheck = validateLocation(profile.location, language);
  const hhCheck = validateHousehold(profile.household, language);
  const errors = [...locCheck.errors, ...hhCheck.errors];

  if (!profile.lifestyle || typeof profile.lifestyle !== 'object') {
    errors.push(
      language === 'hi'
        ? 'कृपया जीवनशैली और घर के विकल्प चुनें।'
        : 'Please select your commute and home lifestyle options.'
    );
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Formats a concise human-readable household summary (omitting zero counts cleanly).
 */
export function formatHouseholdSummary(
  household: HouseholdProfile,
  language: Language = 'en'
): string {
  const parts: string[] = [];
  const totalKids =
    normalizeMemberCount(household.infantsToddlers) +
    normalizeMemberCount(household.children) +
    normalizeMemberCount(household.teens);

  if (household.adults > 0) {
    parts.push(
      language === 'hi'
        ? `${household.adults} वयस्क`
        : `${household.adults} ${household.adults === 1 ? 'adult' : 'adults'}`
    );
  }
  if (totalKids > 0) {
    parts.push(
      language === 'hi'
        ? `${totalKids} बच्चे`
        : `${totalKids} ${totalKids === 1 ? 'child' : 'children'}`
    );
  }
  if (household.elderly > 0) {
    parts.push(
      language === 'hi' ? `${household.elderly} बुजुर्ग` : `${household.elderly} elderly`
    );
  }
  if (household.hasAsthmaOrLungHeart) {
    parts.push(language === 'hi' ? 'श्वसन देखभाल' : 'Respiratory care');
  }
  if (household.hasPregnancy) {
    parts.push(language === 'hi' ? 'गर्भावस्था' : 'Pregnancy');
  }
  if (household.hasPets) {
    parts.push(language === 'hi' ? 'पालतू जानवर' : 'Pets');
  }

  return parts.join(' · ');
}
