import { AppRoute, href } from '@/lib/routes';
import { Redirect } from 'expo-router';

export default function SignupNameRedirect() {
  return <Redirect href={href(AppRoute.Home)} />;
}
