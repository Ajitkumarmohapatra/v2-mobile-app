import {
  resolveStepperPosition,
  type StepperPosition,
} from '@/lib/navigation/flow-steps';
import { useLocalSearchParams, usePathname } from 'expo-router';

/**
 * Where the screen showing this hook sits in its flow, or null when it sits in
 * no flow at all.
 *
 * Route-derived, so every screen that renders a header gets the right answer
 * without being told: forward and backward navigation, a retried step, a resumed
 * journey and a screen with several internal states all resolve through the same
 * lookup, because all any of them changes is the route.
 *
 * `useLocalSearchParams` rather than the global variant on purpose — the header
 * belongs to the focused screen, so its own parameters are the ones that decide,
 * and a navigation elsewhere in the stack must not re-render it.
 *
 * Not memoized: `resolveStepperPosition` is a map lookup, and the params object
 * is rebuilt on every render anyway, so a `useMemo` keyed on it would recompute
 * every time while charging for the comparison.
 */
export function useFlowStepper(): StepperPosition | null {
  const pathname = usePathname();
  const params = useLocalSearchParams();

  return resolveStepperPosition(pathname, params);
}
