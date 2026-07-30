import { router, type Href } from 'expo-router';

export function returnToScreen(target: Href): void {
  if (router.canDismiss()) {
    router.dismissTo(target);
    return;
  }
  router.replace(target);
}
