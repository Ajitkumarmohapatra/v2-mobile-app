import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const LEG_MS = 60;

function useReduceMotion() {
  // Stay conservative until the asynchronous system preference is known.
  const [reduceMotion, setReduceMotion] = useState(true);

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
}

/**
 * A small, repeatable validation cue. It deliberately owns no haptic or error
 * state: the user action/result handler owns semantics, while the field only
 * renders the visual signal it is given.
 */
export function useShake() {
  const translateX = useSharedValue(0);
  const reduceMotion = useReduceMotion();

  const shake = useCallback(() => {
    cancelAnimation(translateX);
    translateX.value = 0;
    if (reduceMotion) return;

    translateX.value = withSequence(
      withTiming(-6, { duration: LEG_MS }),
      withTiming(6, { duration: LEG_MS }),
      withTiming(-4, { duration: LEG_MS }),
      withTiming(4, { duration: LEG_MS }),
      withTiming(0, { duration: LEG_MS }),
    );
  }, [reduceMotion, translateX]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return { shake, shakeStyle };
}

/**
 * Converts an incrementing submission/result signal into a visual shake. The
 * initial value never animates, so mounting or restoring an error is silent.
 */
export function useShakeOnSignal(signal?: number) {
  const { shake, shakeStyle } = useShake();
  const previousSignal = useRef(signal);

  useEffect(() => {
    const changed = signal !== undefined && signal !== previousSignal.current;
    previousSignal.current = signal;
    if (changed) shake();
  }, [shake, signal]);

  return shakeStyle;
}
