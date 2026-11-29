/**
 * @fileoverview Utility for combining conditional Tailwind CSS class names cleanly.
 */

/** Accepted input token types for the `cn` class-name helper. */
export type ClassValue = string | number | boolean | null | undefined | readonly ClassValue[];

/**
 * Joins truthy class-name tokens into a single space-delimited string.
 * Supports nested arrays and ignores falsy values (`false`, `null`, `undefined`, `''`).
 *
 * @param inputs - Class name strings, booleans, nullish values, or nested arrays.
 * @returns Normalized space-separated class string.
 */
export function cn(...inputs: readonly ClassValue[]): string {
  const classes: string[] = [];

  for (const input of inputs) {
    if (!input || typeof input === 'boolean') {
      continue;
    }
    if (Array.isArray(input)) {
      const nested = cn(...input);
      if (nested) {
        classes.push(nested);
      }
      continue;
    }
    const trimmed = String(input).trim();
    if (trimmed) {
      classes.push(trimmed);
    }
  }

  return classes.join(' ');
}
