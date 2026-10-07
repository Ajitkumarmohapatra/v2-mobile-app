import type { InvestmentMode } from '@/hooks/wealth/sip/invest/create/sip-create.helpers';

type CountRange = readonly [min: number, max: number];

/**
 * "N people investing ₹X" ranges, by preset card position
 * [left, middle (most picked), right]. Values are display-only social proof.
 */
const SOCIAL_PROOF_RANGES: Record<
  InvestmentMode,
  readonly [CountRange, CountRange, CountRange]
> = {
  // ₹101 · ₹151 (most picked) · ₹501
  daily: [
    [600, 700],
    [900, 999],
    [400, 500],
  ],
  monthly: [
    [200, 300],
    [500, 600],
    [300, 400],
  ],
  lumpsum: [
    [500, 600],
    [500, 600],
    [500, 600],
  ],
};

const AVATAR_COUNT = 4;

// Module-level caches keep numbers and faces steady for the app session, so
// they don't jump when the user flips tabs or re-renders the screen.
const countCache = new Map<string, number>();
let avatarLetters: string[] | null = null;

const ALPHABET = 'ABCDEFGHIJKLMNOPRSTVY';

function randomInt([min, max]: CountRange): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** Random-but-stable "people investing" count for a preset card. */
export function getSocialProofCount(
  mode: InvestmentMode,
  presetIndex: number,
  amount: number,
): number | null {
  const range = SOCIAL_PROOF_RANGES[mode]?.[presetIndex];
  if (!range) return null;
  const key = `${mode}:${presetIndex}:${amount}`;
  const cached = countCache.get(key);
  if (cached !== undefined) return cached;
  const count = randomInt(range);
  countCache.set(key, count);
  return count;
}

/** Random, distinct initials for the avatar stack (stable per session). */
export function getSocialProofAvatarLetters(): string[] {
  if (!avatarLetters) {
    const pool = ALPHABET.split('');
    avatarLetters = Array.from({ length: AVATAR_COUNT }, () => {
      const index = Math.floor(Math.random() * pool.length);
      return pool.splice(index, 1)[0] ?? 'A';
    });
  }
  return avatarLetters;
}
