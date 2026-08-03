import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

import { textStyles } from '@/lib/theme/theme-tokens';

const fontSizeTokens = Object.keys(textStyles);

const twMerge = extendTailwindMerge({
  /**
   * Stock tailwind-merge treats `text-<size>` as conflicting with `leading-*`,
   * because tailwind's built-in font sizes ship a paired line height. Ours
   * don't — the `fontScale` entries carry a size and letter spacing only, so
   * `text-mobile-body-text` compiles to a lone `font-size`. With the default
   * rule in place, prettier-plugin-tailwindcss sorting `leading-[150%]` ahead of
   * the `text-*` class was enough for the merge to delete the leading outright,
   * so a reformat silently reverted every line height.
   */
  override: {
    conflictingClassGroups: {
      'font-size': [],
    },
  },
  /**
   * Custom `text-*` size utilities (`text-mobile-heading-1`, …) share the `text-`
   * prefix with color utilities (`text-text-primary`). Default tailwind-merge
   * can't tell them apart, so it collapses a size + color pair into one `text-*`
   * and silently drops the size — e.g. a 32px heading falls back to the 14px base.
   * Registering the token names in the `font-size` group keeps size and color
   * separate while still resolving genuine size-vs-size conflicts.
   */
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
