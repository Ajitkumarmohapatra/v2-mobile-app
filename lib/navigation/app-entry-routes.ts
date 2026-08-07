import { AppRoute } from '@/lib/routes';

const APP_ENTRY_PATHNAMES: ReadonlySet<string> = new Set<string>([
  AppRoute.Home,
  AppRoute.Signup,
  AppRoute.SignupVerifyMobile,
]);

export function isAppEntryRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const path = pathname.split('?')[0]?.replace(/\/+$/, '') || '/';
  return APP_ENTRY_PATHNAMES.has(path);
}
