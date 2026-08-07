import { returnToScreen } from '@/lib/navigation/back-routing';
import {
  useNavigation,
  usePreventRemoveContext,
  useRoute,
} from '@react-navigation/native';
import { useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

export interface ScreenBack {
  onBack: (() => void) | undefined;
}
export interface ScreenBackOptions {
  beforeLeave?: () => void;
}

export type ScreenBackIntent = (() => void) | null | undefined;

const USER_DISMISS_ACTIONS = new Set(['POP', 'GO_BACK']);

let nextHandlerId = 0;

const backClaims = new Map<string, string[]>();

function claimBack(routeKey: string, id: string): void {
  const claims = backClaims.get(routeKey);
  if (!claims) {
    backClaims.set(routeKey, [id]);
    return;
  }
  if (!claims.includes(id)) claims.push(id);
}

function releaseBack(routeKey: string, id: string): void {
  const claims = backClaims.get(routeKey);
  if (!claims) return;
  const at = claims.indexOf(id);
  if (at >= 0) claims.splice(at, 1);
  if (claims.length === 0) backClaims.delete(routeKey);
}
function ownsBack(routeKey: string, id: string): boolean {
  const claims = backClaims.get(routeKey);
  if (!claims?.length) return true;
  return claims[0] === id;
}

export function hasScreenBackClaim(): boolean {
  return backClaims.size > 0;
}

export function useScreenBackHandler(onBack: ScreenBackIntent): void {
  const onBackRef = useRef<ScreenBackIntent>(onBack);
  onBackRef.current = onBack;

  const intercept = onBack !== undefined;
  const routeKey = useRoute().key;
  const [id] = useState(() => `screen-back-${(nextHandlerId += 1)}`);
  useFocusEffect(
    useCallback(() => {
      if (!intercept) return;
      claimBack(routeKey, id);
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
    }, [id, intercept, routeKey]),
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
      event.preventDefault();
      if (!ownsBack(routeKey, id)) return;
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

  useScreenBackHandler(target ? leave : null);

  return { onBack: target ? leave : undefined };
}
