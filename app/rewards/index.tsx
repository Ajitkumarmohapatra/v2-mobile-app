import { homeRoute } from '@/lib/routes';
import { Redirect } from 'expo-router';

/**
 * Compatibility shim. Refer is a state of the home shell, not a screen —
 * nothing in the app navigates here any more, and this exists only so links
 * minted before the shell (a notification, an old build's share URL) still
 * land on the right section. A redirect, so no history entry survives it.
 */
export default function RewardsRedirect() {
  return <Redirect href={homeRoute('refer')} />;
}
