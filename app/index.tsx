import { ROUTES } from '@/lib/routes';
import { Redirect } from 'expo-router';

/** App entry — the product flow starts at signup (welcome → verify → details).
 */
export default function Index() {
  return <Redirect href={ROUTES.signup} />;
}
