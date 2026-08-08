import { HOME_SCREEN_PARAM, type HomeScreenKey } from '@/lib/home/home-screen';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { homeRoute } from '@/lib/routes';
import { router } from 'expo-router';

export function switchHomeScreen(screen: HomeScreenKey): void {
  router.setParams({ [HOME_SCREEN_PARAM]: screen });
}

export function openHomeScreen(screen: HomeScreenKey): void {
  returnToScreen(homeRoute(screen));
}
