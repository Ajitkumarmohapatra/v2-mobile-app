import { usePathname } from 'expo-router';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { haptics, silentHaptics, type HapticType } from './haptics';

/**
 * Existing route scope retained for legacy, out-of-scope app surfaces.
 *
 * `/rewards` is deliberately absent: it is a v2 screen now, and copy/share are
 * exactly the actions where the confirmation tap is the only feedback.
 */
const EXCLUDED_PREFIXES = ['/lamf'] as const;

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

export const useHaptics = () => useContext(HapticsContext);
