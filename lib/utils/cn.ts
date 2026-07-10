import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

import { textStyles } from '@/lib/theme/theme-tokens';

/**
 * Custom `text-*` size utilities (`text-mobile-heading-1`, …) share the `text-`
 * prefix with color utilities (`text-text-primary`). Default tailwind-merge
 * can't tell them apart, so it collapses a size + color pair into one `text-*`
 * and silently drops the size — e.g. a 32px heading falls back to the 14px base.
 * Registering the token names in the `font-size` group keeps size and color
 * separate while still resolving genuine size-vs-size conflicts.
 */
const fontSizeTokens = Object.keys(textStyles);

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: fontSizeTokens }],
    },
  },
});

/** Merge conditional class names and resolve Tailwind conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
