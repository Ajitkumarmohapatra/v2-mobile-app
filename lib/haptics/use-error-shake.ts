import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useHaptics } from './haptics-provider';

/** Horizontal travel of the first swing, in px. Later swings decay from it. */
const SHAKE_AMPLITUDE = 8;
/** Per-leg duration. Six legs plus the settle land the wobble at ~350ms. */
const SHAKE_LEG_MS = 50;

/**
 * A decaying left-right wobble: out, across, back, across, and settle. The
 * decay is what keeps it reading as a physical wobble rather than a slide.
 */
const shakeSequence = () =>
  withSequence(
    withTiming(-SHAKE_AMPLITUDE, { duration: SHAKE_LEG_MS }),
    withTiming(SHAKE_AMPLITUDE, { duration: SHAKE_LEG_MS }),
    withTiming(-SHAKE_AMPLITUDE * 0.6, { duration: SHAKE_LEG_MS }),
    withTiming(SHAKE_AMPLITUDE * 0.6, { duration: SHAKE_LEG_MS }),
    withTiming(-SHAKE_AMPLITUDE * 0.25, { duration: SHAKE_LEG_MS }),
    withTiming(SHAKE_AMPLITUDE * 0.25, { duration: SHAKE_LEG_MS }),
    withTiming(0, { duration: SHAKE_LEG_MS }),
  );

/** Tracks the system "Reduce Motion" switch, including changes while running. */
const useReduceMotion = () => {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => undefined);

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
};

/**
 * `shakeStyle` goes on an `Animated.View` wrapping the element that should
 * wobble; `shake` fires the wobble plus its Error haptic and is safe to call
 * repeatedly. The style's type is inferred from `useAnimatedStyle` rather than
 * annotated — the exported `AnimatedStyle` alias covers text styles too, and is
 * wider than what an `Animated.View` accepts.
 */
export type ErrorShake = ReturnType<typeof useShake>;

/**
 * The error signal from the spec: a wobble of the offending element paired with
 * the Error haptic. The two are never separated, so one call fires both.
 *
 * Under system Reduce Motion the wobble is dropped but the haptic still fires —
 * the feedback moves to the channel that remains available rather than
 * disappearing.
 */
export function useShake() {
  const translateX = useSharedValue(0);
  const reduceMotion = useReduceMotion();
  const { error } = useHaptics();

  const shake = useCallback(() => {
    error();
    if (!reduceMotion) translateX.value = shakeSequence();
  }, [error, reduceMotion, translateX]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return { shakeStyle, shake };
}

/**
 * `useShake` driven by a field's own validity, so a component wires the whole
 * spec row in one line. Fires only on the transition into an invalid state:
 * an error that stays on screen across re-renders buzzes once, not on each
 * keystroke that leaves it unresolved.
 */
export function useErrorShake(invalid: boolean, enabled = true): ErrorShake {
  const { shakeStyle, shake } = useShake();
  const wasInvalid = useRef(invalid);

  useEffect(() => {
    const entered = invalid && !wasInvalid.current;
    wasInvalid.current = invalid;
    if (entered && enabled) shake();
  }, [enabled, invalid, shake]);

  return { shakeStyle, shake };
}
