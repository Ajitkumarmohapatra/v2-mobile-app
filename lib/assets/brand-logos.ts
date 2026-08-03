import { useColorScheme } from 'nativewind';

const WORDMARK_LIGHT = require('@/assets/images/bm-logo-wordmark-light.png');
const WORDMARK_DARK = require('@/assets/images/bm-logo-wordmark-dark.png');

/** BlinkMoney wordmark for the active theme (dark asset on dark scheme). */
export function useWordmarkSource(): number {
  const { colorScheme } = useColorScheme();
  return colorScheme === 'dark' ? WORDMARK_DARK : WORDMARK_LIGHT;
}
