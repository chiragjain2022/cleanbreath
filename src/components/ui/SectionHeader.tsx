/**
 * @fileoverview Reusable section header pairing an `IconBadge`, heading, subtitle, and optional action slot.
 */

import React from 'react';

import { cn } from '@/utils/cn';

import { IconBadge, type IconBadgeTone } from './IconBadge';

/** Props accepted by `SectionHeader`. */
export interface SectionHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly icon?: React.ReactNode;
  readonly tone?: IconBadgeTone;
  readonly headingLevel?: 'h2' | 'h3';
  readonly action?: React.ReactNode;
  readonly className?: string;
}

/**
 * Consistent section heading block used across plan, impact, community, and methodology sections.
 *
 * @param props - Section title, optional subtitle, icon badge tone, heading level, and trailing action.
 * @returns Accessible section header container.
 */
export function SectionHeader({
  title,
  subtitle,
  icon,
  tone = 'emerald',
  headingLevel = 'h2',
  action,
  className,
}: SectionHeaderProps): React.ReactElement {
  const HeadingTag = headingLevel;

  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex items-center gap-3 min-w-0">
        {icon ? <IconBadge icon={icon} tone={tone} size="md" /> : null}
        <div className="min-w-0">
          <HeadingTag className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </HeadingTag>
          {subtitle ? (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
