import type { Language } from './profile.ts';

/** Target organiser group for community air-quality action briefs. */
export type CommunityAudience = 'rwa' | 'school' | 'neighbourhood';

/** Strategic initiative pillar inside a community air-action brief. */
export interface CommunityPillar {
  title: string;
  leadAction: string;
  howToStart: string;
  estimatedImpact: string;
  budgetLevel: string;
}

/** Structured shareable neighbourhood, RWA, or school smog action plan. */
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
