import { useCallback, useRef } from 'react';

import { useFocusEffect, type Href } from 'expo-router';
import { BackHandler } from 'react-native';

import { returnToScreen } from '@/lib/navigation/back-routing';

export interface ScreenBack {
  /**
   * Handler for the header back control. Undefined when the screen has no
   * back destination — render no control rather than a dead one.
   */
  onBack: (() => void) | undefined;
}

/**
 * The one back contract: a screen names where its Back goes, and both the
 * header control and Android's hardware back land there.
 *
 * `target` is an explicit destination, never a pop. Screens differ in how they
 * are reached — pushed from a card, replaced into from the step before,
 * restored cold from a deep link — and a pop resolves differently in each,
 * which is how Back ended up landing on a step the order had already moved
 * past.
 *
 * Pass `null` for a screen that must not go back at all: a gated signup step
 * the user is bounced forward from, or a terminal screen whose previous entry
 * is a spent OTP. Hardware back is swallowed there, so the OS cannot do what
 * the UI deliberately does not offer.
 */
export interface ScreenBackOptions {
  /**
   * Cleanup to run before leaving — clearing a spent request, resetting a
   * draft. Runs on both the header control and hardware back, so the two
   * cannot leave the store in different states.
   */
  beforeLeave?: () => void;
}

export function useScreenBack(
  target: Href,
  options?: ScreenBackOptions,
): { onBack: () => void };
export function useScreenBack(
  target: Href | null,
  options?: ScreenBackOptions,
): ScreenBack;
export function useScreenBack(
  target: Href | null,
  options?: ScreenBackOptions,
): ScreenBack {
  // Read through a ref so a caller can pass an inline closure without
  // re-registering the hardware handler on every render.
  const beforeLeaveRef = useRef(options?.beforeLeave);
  beforeLeaveRef.current = options?.beforeLeave;

  const leave = useCallback(() => {
    if (!target) return;
    beforeLeaveRef.current?.();
    returnToScreen(target);
  }, [target]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          leave();
          return true;
        },
      );
      return () => subscription.remove();
    }, [leave]),
  );

  return { onBack: target ? leave : undefined };
}
