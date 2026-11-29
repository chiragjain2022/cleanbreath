import { describe, expect, it } from 'vitest';

import type { HouseholdProfile } from '@/types';
import { DEMO_PROFILE } from '@/utils/airQuality';
import {
  countHouseholdMembers,
  formatHouseholdSummary,
  normalizeMemberCount,
  validateHousehold,
  validateLocation,
  validateProfile,
} from '@/utils/profileValidation';

describe('profileValidation', () => {
  it('normalizes member counts including negative, NaN, float, and over-max values', () => {
    expect(normalizeMemberCount(2.9)).toBe(2);
    expect(normalizeMemberCount(-3)).toBe(0);
    expect(normalizeMemberCount(Number.NaN)).toBe(0);
    expect(normalizeMemberCount('5')).toBe(5);
    expect(normalizeMemberCount(99)).toBe(15);
  });

  it('counts household members and handles empty/zero-children/elderly-only profiles', () => {
    expect(countHouseholdMembers(null)).toBe(0);
    expect(
      countHouseholdMembers({
        adults: 0,
        infantsToddlers: 0,
        children: 0,
        teens: 0,
        elderly: 1,
      })
    ).toBe(1);
    expect(
      countHouseholdMembers({
        adults: 2,
        infantsToddlers: 0,
        children: 0,
        teens: 0,
        elderly: 0,
      })
    ).toBe(2);
  });

  it('validates location coordinates and city name in EN and HI', () => {
    expect(validateLocation(null, 'en').valid).toBe(false);
    expect(validateLocation(null, 'hi').errors[0]).toContain('शहर');
    expect(
      validateLocation({ name: '   ', latitude: 95, longitude: -200 }, 'en').errors
    ).toHaveLength(3);
    expect(validateLocation(DEMO_PROFILE.location, 'en').valid).toBe(true);
  });

  it('validates household allowing 0 adults or 0 children when total >= 1, rejecting 0 total or negative counts', () => {
    expect(validateHousehold(null, 'en').valid).toBe(false);
    expect(
      validateHousehold(
        { adults: 0, infantsToddlers: 0, children: 0, teens: 0, elderly: 0 },
        'en'
      ).valid
    ).toBe(false);

    expect(
      validateHousehold(
        { adults: 0, infantsToddlers: 0, children: 0, teens: 0, elderly: 1 },
        'en'
      ).valid
    ).toBe(true);

    expect(
      validateHousehold(
        { adults: 2, infantsToddlers: 0, children: 0, teens: 0, elderly: 0 },
        'en'
      ).valid
    ).toBe(true);

    const negative = validateHousehold(
      { adults: -1, infantsToddlers: 0, children: 2, teens: 0, elderly: 0 },
      'hi'
    );
    expect(negative.valid).toBe(false);
    expect(negative.errors[0]).toContain('शून्य');
  });

  it('validates full profiles including empty/partial profiles in EN and HI', () => {
    expect(validateProfile(null, 'en').valid).toBe(false);
    expect(validateProfile(null, 'hi').errors[0]).toContain('अधूरी');
    expect(validateProfile({}, 'en').valid).toBe(false);
    expect(validateProfile({}, 'hi').errors.length).toBeGreaterThanOrEqual(3);
    expect(validateLocation({ name: '', latitude: 99, longitude: 200 }, 'hi').errors).toHaveLength(
      3
    );
    expect(validateHousehold(null, 'hi').valid).toBe(false);
    expect(
      validateHousehold(
        { adults: 0, infantsToddlers: 0, children: 0, teens: 0, elderly: 0 },
        'hi'
      ).valid
    ).toBe(false);
    expect(validateProfile(DEMO_PROFILE, 'en').valid).toBe(true);
  });

  it('formats household summary omitting zero counts and handling singular/plural in EN and HI', () => {
    const zeroKids: HouseholdProfile = {
      adults: 1,
      infantsToddlers: 0,
      children: 0,
      teens: 0,
      elderly: 0,
      hasAsthmaOrLungHeart: false,
      hasPregnancy: true,
      hasPets: true,
    };
    const enSummary = formatHouseholdSummary(zeroKids, 'en');
    expect(enSummary).toBe('1 adult · Pregnancy · Pets');
    expect(enSummary).not.toContain('child');

    const fullEn = formatHouseholdSummary(DEMO_PROFILE.household, 'en');
    expect(fullEn).toContain('adults');
    expect(fullEn).toContain('child');
    expect(fullEn).toContain('elderly');
    expect(fullEn).toContain('Respiratory care');

    const multiKidsEn = formatHouseholdSummary(
      { ...DEMO_PROFILE.household, children: 2 },
      'en'
    );
    expect(multiKidsEn).toContain('children');

    const hiSummary = formatHouseholdSummary(
      { ...DEMO_PROFILE.household, hasPregnancy: true, hasPets: true },
      'hi'
    );
    expect(hiSummary).toContain('वयस्क');
    expect(hiSummary).toContain('बच्चे');
    expect(hiSummary).toContain('बुजुर्ग');
    expect(hiSummary).toContain('श्वसन देखभाल');
    expect(hiSummary).toContain('गर्भावस्था');
    expect(hiSummary).toContain('पालतू जानवर');
  });
});
