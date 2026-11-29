/**
 * @fileoverview Reusable glassmorphism surface card supporting elevation and padding variants.
 */

import React from 'react';

import { cn } from '@/utils/cn';

/** Supported visual variants for `Card`. */
export type CardVariant = 'default' | 'subtle' | 'elevated' | 'alert';

/** Supported internal padding scales for `Card`. */
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

const CARD_VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'cb-card',
  subtle: 'cb-card-subtle',
  elevated: 'cb-card shadow-xl',
  alert: 'cb-card border-rose-500/35 bg-rose-500/5',
};

const CARD_PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

/** Props accepted by `Card`. */
export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  readonly as?: 'div' | 'section' | 'article';
  readonly variant?: CardVariant;
  readonly padding?: CardPadding;
}

/**
 * Standard CleanBreath glass surface container enforcing shared border, radius, and shadow tokens.
 *
 * @param props - Semantic tag, visual variant, padding scale, and standard HTML attributes.
 * @returns Styled glass container element.
 */
export function Card({
  as = 'div',
  variant = 'default',
  padding = 'md',
  className,
  children,
  ...rest
}: CardProps): React.ReactElement {
  const Component = as;
  return (
    <Component
      className={cn(CARD_VARIANT_CLASSES[variant], CARD_PADDING_CLASSES[padding], className)}
      {...rest}
    >
      {children}
    </Component>
  );
}
