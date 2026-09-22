import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const LEG_MS = 60;

/**
 * One answer, one listener, shared by every control on screen.
 *
 * Asked per control this cost a native round-trip and a re-render each — a form
 * with seven fields probed the same system preference seven times on mount and
 * re-rendered seven times when it came back. The preference is global, so the
 * subscription is too, and a control that mounts later gets the answer already
 * on hand instead of starting at the conservative default all over again.
 */
let reduceMotionCache: boolean | null = null;
const reduceMotionListeners = new Set<() => void>();
let reduceMotionSubscribed = false;

function publishReduceMotion(enabled: boolean) {
  if (reduceMotionCache === enabled) return;
  reduceMotionCache = enabled;
  reduceMotionListeners.forEach((listener) => listener());
}

function ensureReduceMotionSubscription() {
  if (reduceMotionSubscribed) return;
  reduceMotionSubscribed = true;
  void AccessibilityInfo.isReduceMotionEnabled()
    .then(publishReduceMotion)
    .catch(() => undefined);
  AccessibilityInfo.addEventListener(
    'reduceMotionChanged',
    publishReduceMotion,
  );
}

function subscribeReduceMotion(listener: () => void) {
  ensureReduceMotionSubscription();
  reduceMotionListeners.add(listener);
  return () => {
    reduceMotionListeners.delete(listener);
  };
}

// Stay conservative until the asynchronous system preference is known.
const readReduceMotion = () => reduceMotionCache ?? true;

function useReduceMotion() {
  return useSyncExternalStore(subscribeReduceMotion, readReduceMotion);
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
    translateX.set(0);
    if (reduceMotion) return;

    translateX.set(
      withSequence(
        withTiming(-6, { duration: LEG_MS }),
        withTiming(6, { duration: LEG_MS }),
        withTiming(-4, { duration: LEG_MS }),
        withTiming(4, { duration: LEG_MS }),
        withTiming(0, { duration: LEG_MS }),
      ),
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
