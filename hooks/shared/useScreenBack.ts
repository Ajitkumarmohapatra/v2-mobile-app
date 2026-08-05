import { useCallback, useEffect, useRef, useState } from 'react';

import {
  useNavigation,
  usePreventRemoveContext,
  useRoute,
} from '@react-navigation/native';
import { useFocusEffect, type Href } from 'expo-router';
import { BackHandler, Platform } from 'react-native';

import { returnToScreen } from '@/lib/navigation/back-routing';

export interface ScreenBack {
  /**
   * Handler for the header back control. Undefined when the screen has no
   * back destination — render no control rather than a dead one.
   */
  onBack: (() => void) | undefined;
}

/**
 * The one back contract: a screen names where its Back goes, and the header
 * control, Android's hardware back and iOS' swipe-back all land there.
 *
 * `target` is an explicit destination, never a pop. Screens differ in how they
 * are reached — pushed from a card, replaced into from the step before,
 * restored cold from a deep link — and a pop resolves differently in each,
 * which is how Back ended up landing on a step the order had already moved
 * past.
 *
 * Pass `null` for a screen that must not go back at all: a gated signup step
 * the user is bounced forward from, or a terminal screen whose previous entry
 * is a spent OTP. The native back is swallowed there, so the OS cannot do what
 * the UI deliberately does not offer.
 */
export interface ScreenBackOptions {
  /**
   * Cleanup to run before leaving — clearing a spent request, resetting a
   * draft. Runs on every route into Back — header control, hardware back,
   * swipe — so they cannot leave the store in different states.
   */
  beforeLeave?: () => void;
}

/**
 * What a screen wants done with a native back.
 *
 * - a function — run it instead of whatever the OS would have done;
 * - `null` — swallow it: this screen has no back destination but must not be
 *   the one that closes the app;
 * - `undefined` — do not intercept at all. Reserved for the app's real entry
 *   screens, where closing the app *is* the expected behaviour.
 */
export type ScreenBackIntent = (() => void) | null | undefined;

/**
 * Navigation actions that mean *the user asked to leave this screen*: iOS'
 * swipe-back, which arrives as a pop once the native dismissal is cancelled,
 * and the browser back button on web.
 *
 * Everything else — the `replace`/`dismissTo` this hook and the flows
 * themselves issue to move forward — is the app navigating on purpose and has
 * to pass straight through, or a screen could never be left at all.
 */
const USER_DISMISS_ACTIONS = new Set(['POP', 'GO_BACK']);

/** Distinguishes concurrent registrations in the prevent-remove registry. */
let nextHandlerId = 0;

/**
 * Route every native back on this screen — Android hardware/gesture back, iOS
 * swipe-back, browser back — through `onBack`.
 *
 * Use this directly when Back is not a static destination: a webview that has
 * to tear down its session, a step that is locked once it succeeds. Screens
 * whose Back is simply "go to this route" should use {@link useScreenBack}.
 */
export function useScreenBackHandler(onBack: ScreenBackIntent): void {
  // Read through a ref so a caller can pass an inline closure without
  // re-registering the native handlers on every render.
  const onBackRef = useRef<ScreenBackIntent>(onBack);
  onBackRef.current = onBack;

  const intercept = onBack !== undefined;

  // Android delivers hardware and gesture back here. Registered on focus, so
  // the focused screen answers before the navigator does and the press never
  // reaches it — a stack one entry deep, which is every flow that `replace`s
  // between its steps, can no longer fall through to the OS and close the app
  // mid-flow. Web has no `BackHandler`; the browser's back arrives through
  // `beforeRemove` below instead.
  useFocusEffect(
    useCallback(() => {
      if (!intercept || Platform.OS === 'web') return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          onBackRef.current?.();
          return true;
        },
      );
      return () => subscription.remove();
    }, [intercept]),
  );

  useDismissInterception(intercept, onBackRef);
}

/**
 * iOS swipe-back, and the browser back button on web.
 *
 * Neither reaches `BackHandler`. Marking the route as prevent-remove sets
 * `preventNativeDismiss` on the native screen: the swipe still tracks the
 * finger, but iOS cancels the dismissal at the end and reports it back as a
 * pop rather than tearing the screen down. That pop lands here as
 * `beforeRemove`, where it becomes the screen's own back destination instead.
 */
function useDismissInterception(
  intercept: boolean,
  onBackRef: { current: ScreenBackIntent },
): void {
  const navigation = useNavigation();
  const routeKey = useRoute().key;
  const { setPreventRemove } = usePreventRemoveContext();
  const [id] = useState(() => `screen-back-${(nextHandlerId += 1)}`);

  useEffect(() => {
    // Throws when the route is already gone from the navigator — a screen can
    // still re-render mid-removal, and there is nothing left to swipe there.
    try {
      setPreventRemove(id, routeKey, intercept);
    } catch {
      return;
    }
    return () => setPreventRemove(id, routeKey, false);
  }, [id, intercept, routeKey, setPreventRemove]);

  useEffect(() => {
    if (!intercept) return;
    return navigation.addListener('beforeRemove', (event) => {
      if (!USER_DISMISS_ACTIONS.has(event.data.action.type)) return;
      event.preventDefault();
      onBackRef.current?.();
    });
  }, [intercept, navigation, onBackRef]);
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
  // re-registering the native handlers on every render.
  const beforeLeaveRef = useRef(options?.beforeLeave);
  beforeLeaveRef.current = options?.beforeLeave;

  const leave = useCallback(() => {
    if (!target) return;
    beforeLeaveRef.current?.();
    returnToScreen(target);
  }, [target]);

  useScreenBackHandler(target ? leave : null);

  return { onBack: target ? leave : undefined };
}
