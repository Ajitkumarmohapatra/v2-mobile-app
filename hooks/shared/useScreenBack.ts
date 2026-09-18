import { returnToScreen } from '@/lib/navigation/back-routing';
import { useFocusEffect, type Href } from 'expo-router';
import {
  useNavigation,
  usePreventRemoveContext,
  useRoute,
} from 'expo-router/react-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

export interface ScreenBack {
  onBack: (() => void) | undefined;
}
export interface ScreenBackOptions {
  beforeLeave?: () => void;
  /** See {@link SCREEN_BACK_PRIORITY}. */
  priority?: number;
}

export type ScreenBackIntent = (() => void) | null | undefined;

/**
 * Who owns Back when one route has more than one claim on it.
 *
 * Mount order used to decide it, and mount order is not something a screen
 * controls: `useFocusEffect` is a plain effect, so a child that mounts in its
 * parent's first commit claims *before* the parent and loses, while the same
 * child mounted later claims after it and wins. The same component therefore
 * owned Back or did not depending on what the screen happened to render on its
 * first pass. Priority is declared instead, so the answer is the same every
 * time.
 */
export const SCREEN_BACK_PRIORITY = {
  /** A screen's own Back. */
  screen: 0,
  /**
   * Content laid *over* a screen — an in-app web view, a takeover. Back
   * dismisses what the user is looking at before it leaves the screen.
   */
  overlay: 10,
} as const;

const USER_DISMISS_ACTIONS = new Set(['POP', 'GO_BACK']);

let nextHandlerId = 0;
let nextClaimSeq = 0;

interface BackClaim {
  id: string;
  priority: number;
  seq: number;
}

const backClaims = new Map<string, BackClaim[]>();

function claimBack(routeKey: string, id: string, priority: number): void {
  let claims = backClaims.get(routeKey);
  if (!claims) {
    claims = [];
    backClaims.set(routeKey, claims);
  }
  if (claims.some((claim) => claim.id === id)) return;
  claims.push({ id, priority, seq: (nextClaimSeq += 1) });
}

function releaseBack(routeKey: string, id: string): void {
  const claims = backClaims.get(routeKey);
  if (!claims) return;
  const at = claims.findIndex((claim) => claim.id === id);
  if (at >= 0) claims.splice(at, 1);
  if (claims.length === 0) backClaims.delete(routeKey);
}

/** Highest priority wins; equal priority falls back to the newest claim. */
function ownsBack(routeKey: string, id: string): boolean {
  const claims = backClaims.get(routeKey);
  if (!claims?.length) return true;
  let owner = claims[0];
  for (const claim of claims) {
    if (
      claim.priority > owner.priority ||
      (claim.priority === owner.priority && claim.seq > owner.seq)
    ) {
      owner = claim;
    }
  }
  return owner.id === id;
}

export function useScreenBackHandler(
  onBack: ScreenBackIntent,
  options?: { priority?: number },
): void {
  const onBackRef = useRef<ScreenBackIntent>(onBack);
  onBackRef.current = onBack;

  const priority = options?.priority ?? SCREEN_BACK_PRIORITY.screen;
  const intercept = onBack !== undefined;
  const routeKey = useRoute().key;
  const [id] = useState(() => `screen-back-${(nextHandlerId += 1)}`);
  useFocusEffect(
    useCallback(() => {
      if (!intercept) return;
      claimBack(routeKey, id, priority);
      if (Platform.OS === 'web') return () => releaseBack(routeKey, id);

      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (!ownsBack(routeKey, id)) return false;
          onBackRef.current?.();
          return true;
        },
      );
      return () => {
        subscription.remove();
        releaseBack(routeKey, id);
      };
    }, [id, intercept, priority, routeKey]),
  );

  useDismissInterception(intercept, onBackRef, routeKey, id);
}

function useDismissInterception(
  intercept: boolean,
  onBackRef: { current: ScreenBackIntent },
  routeKey: string,
  id: string,
): void {
  const navigation = useNavigation();
  const { setPreventRemove } = usePreventRemoveContext();

  useEffect(() => {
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
      // Ownership first. Cancelling the pop and *then* standing down left the
      // dismissal blocked with nothing put in its place — Back did nothing at
      // all. Every listener on the route still runs, so the owner's own
      // `preventDefault` below is what holds the screen.
      if (!ownsBack(routeKey, id)) return;
      event.preventDefault();
      onBackRef.current?.();
    });
  }, [id, intercept, navigation, onBackRef, routeKey]);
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
  const beforeLeaveRef = useRef(options?.beforeLeave);
  beforeLeaveRef.current = options?.beforeLeave;

  const leave = useCallback(() => {
    if (!target) return;
    beforeLeaveRef.current?.();
    returnToScreen(target);
  }, [target]);

  useScreenBackHandler(target ? leave : null, { priority: options?.priority });

  return { onBack: target ? leave : undefined };
}
