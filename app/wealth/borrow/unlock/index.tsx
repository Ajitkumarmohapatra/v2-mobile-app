import { Text, View } from 'react-native';

import { Page, PageHeader } from '@/components/ui-v2/page';

/**
 * STUB — LAMF unlock-credit screen.
 *
 * Borrow-intent users reach this after completing PAN → email → bank setup.
 * The full flow (port of v1 `app/home/borrow`: portfolio summary, ₹25k unlock
 * threshold, CreditUnlockCard, CreditLineFlow webview) is a separate step.
 * See lib/routes.ts `borrowUnlock`.
 */
export default function BorrowUnlockScreen() {
  return (
    <Page>
      <PageHeader logo={true} />
      <View className="w-full flex-1 items-center justify-center gap-2 px-6">
        <Text className="text-center font-mulish-bold text-lg text-text-primary">
          Unlock your credit line
        </Text>
        <Text className="text-center text-base text-text-secondary">
          Loan against your mutual funds — coming next. This screen is a
          placeholder while the LAMF flow is built.
        </Text>
      </View>
    </Page>
  );
}
