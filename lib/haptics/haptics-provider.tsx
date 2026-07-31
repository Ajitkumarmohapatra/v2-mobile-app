import { usePathname } from 'expo-router';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { haptics, silentHaptics, type HapticType } from './haptics';

/**
 * Route prefixes the haptic spec puts out of scope: LAMF / Borrow and Rewards.
 *
 * The gate lives on the pathname rather than on a layout wrapper because the
 * app has a single root `_layout`, and because anything added under these
 * prefixes later is excluded without a call site remembering to opt out.
 */
const EXCLUDED_PREFIXES = ['/lamf', '/rewards'] as const;

const isExcluded = (pathname: string) =>
  EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

const HapticsContext = createContext<Record<HapticType, () => void>>(haptics);

export function HapticsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const value = useMemo(
    () => (isExcluded(pathname) ? silentHaptics : haptics),
    [pathname],
  );

  return (
    <HapticsContext.Provider value={value}>{children}</HapticsContext.Provider>
  );
}

/**
 * The haptic API already bound to the current route's scope, so components stay
 * unaware of which screens are excluded.
 */
export const useHaptics = () => useContext(HapticsContext);
