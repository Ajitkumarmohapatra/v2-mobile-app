import { activityTransactionsRouteFromSearchParams } from '@/lib/routes';
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function WealthTransactionsRedirect() {
  const params = useLocalSearchParams<{
    orderId?: string | string[];
    type?: string | string[];
  }>();

  return <Redirect href={activityTransactionsRouteFromSearchParams(params)} />;
}
