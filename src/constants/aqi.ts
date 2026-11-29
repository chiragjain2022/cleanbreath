/**
 * @fileoverview Air quality index thresholds, severity colours, and section accent tokens.
 */

/** US AQI category upper boundaries used consistently across gauge, pills, charts, and alerts. */
export const AQI_THRESHOLDS = {
  GOOD_MAX: 50,
  MODERATE_MAX: 100,
  POOR_MAX: 200,
  VERY_POOR_MAX: 300,
  EMERGENCY_MIN: 301,
  SCALE_MAX: 500,
  MANUAL_MAX: 999,
  goodMax: 50,
  moderateMax: 100,
  poorMax: 200,
  veryPoorMax: 300,
  emergencyMin: 301,
  scaleMax: 500,
  manualMax: 999,
} as const;

/** Canonical hex colour tokens for AQI severity levels. */
export const AQI_COLORS = {
  GOOD: '#059669',
  MODERATE: '#d97706',
  POOR: '#ea580c',
  VERY_POOR: '#dc2626',
  SEVERE: '#991b1b',
  SEVERE_ACCENT: '#b91c1c',
  good: '#059669',
  moderate: '#d97706',
  poor: '#ea580c',
  veryPoor: '#dc2626',
  severe: '#991b1b',
  severeAccent: '#b91c1c',
} as const;

/** Accent colours assigned to each plan recommendation section. */
export const CATEGORY_ACCENTS = {
  ROUTINE: '#38BDF8',
  INDOOR: '#34D399',
  SWAP: '#FBBF24',
  MEMBER: '#A78BFA',
  routine: '#38BDF8',
  indoor: '#34D399',
  swap: '#FBBF24',
  member: '#A78BFA',
} as const;
