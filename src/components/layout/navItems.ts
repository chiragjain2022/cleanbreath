/**
 * @fileoverview Shared navigation item definition for desktop sidebar and mobile tab bar.
 */

import {
  BarChart3,
  CheckSquare,
  ClipboardList,
  MessageSquare,
  Users,
} from 'lucide-react';

import { getCopy } from '@/i18n';
import type { Language, TabId } from '@/types';

/** Navigation tab descriptor rendered in `AppSidebar` and `MobileBottomNav`. */
export interface NavItemDescriptor {
  readonly id: TabId;
  readonly label: string;
  readonly mobileLabel: string;
  readonly icon: typeof ClipboardList;
}

/**
 * Builds the localized primary navigation tab definitions.
 *
 * @param language - Active UI language.
 * @returns Ordered list of primary navigation items.
 */
export function buildPrimaryNavItems(language: Language): NavItemDescriptor[] {
  const copy = getCopy(language);
  const isHindi = language === 'hi';

  return [
    {
      id: 'plan',
      label: copy.nav.plan,
      mobileLabel: isHindi ? 'योजना' : 'Plan',
      icon: ClipboardList,
    },
    {
      id: 'chat',
      label: isHindi ? 'AI से पूछें' : 'Ask AI',
      mobileLabel: isHindi ? 'AI पूछें' : 'Ask AI',
      icon: MessageSquare,
    },
    {
      id: 'tracker',
      label: copy.nav.tracker,
      mobileLabel: isHindi ? 'ट्रैकर' : 'Tracker',
      icon: CheckSquare,
    },
    {
      id: 'impact',
      label: copy.nav.impact,
      mobileLabel: isHindi ? 'प्रभाव' : 'Impact',
      icon: BarChart3,
    },
    {
      id: 'community',
      label: copy.nav.community,
      mobileLabel: isHindi ? 'समुदाय' : 'Community',
      icon: Users,
    },
  ];
}
