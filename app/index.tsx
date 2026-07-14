import { ROUTES } from '@/lib/routes';
import { Redirect } from 'expo-router';

/** App entry — the product flow starts at signup (welcome → verify → details).
 * The ui-v2 kit showcase lives at `/component-gallery`. */
export default function Index() {
  return <Redirect href={ROUTES.signup} />;
}
