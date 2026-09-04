import { InviteLandingRedirect } from '@/components/app/invite/invite-landing-redirect';
import { useLocalSearchParams } from 'expo-router';

/**
 * `https://blinkmoney.in/invite/<code>` — the path-segment form.
 *
 * Declared in the association files as `/invite/*` and matched on Android by
 * the `/invite` `pathPrefix`, so the OS hands these to the app. Without a route
 * here expo-router has no match and the link dead-ends on a 404 after the app
 * has already opened — the same trap `app/open/[...slug].tsx` exists to avoid.
 */
export default function InvitePathScreen() {
  const { code } = useLocalSearchParams<{ code?: string | string[] }>();
  const pathCode = Array.isArray(code) ? code[0] : code;

  return <InviteLandingRedirect pathCode={pathCode} />;
}
