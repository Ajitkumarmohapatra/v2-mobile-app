import { AppRoute, href } from '@/lib/routes';
import { Redirect } from 'expo-router';

export default function SignupIntentRedirect() {
  return <Redirect href={href(AppRoute.Home)} />;
}
