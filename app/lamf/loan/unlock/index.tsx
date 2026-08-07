import { homeRoute } from '@/lib/routes';
import { Redirect } from 'expo-router';

/**
 * Compatibility shim. Borrow is a state of the home shell, not a screen —
 * nothing in the app navigates here any more, and this exists only so links
 * minted before the shell still land on the right section. A redirect, so no
 * history entry survives it.
 */
export default function BorrowUnlockRedirect() {
  return <Redirect href={homeRoute('borrow')} />;
}
