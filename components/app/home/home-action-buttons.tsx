import { Gift, Plus } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href } from '@/lib/routes';
import { resetSipDraftForNewOrder } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';

function startNewSip(): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE, {
    source_is_primary: true,
  });
  resetSipDraftForNewOrder();
  router.push(href(AppRoute.SipInvestCreate));
}

/** Invest more + Refer CTAs (`5723:20730`). */
export function HomeActionButtons() {
  return (
    <View className="w-full flex-row gap-space-8">
      <Button
        className="flex-1"
        icon={Plus}
        iconPosition="left"
        size="lg"
        widthStyle="fill"
        onPress={startNewSip}
      >
        Invest more
      </Button>

      <Pressable
        accessibilityRole="button"
        className="flex-row items-center justify-center gap-1 rounded-button border border-text-secondary bg-buttons-secondary px-space-24 py-space-16"
      >
        <NativeWindLucideIcon
          className="text-text-primary"
          icon={Gift}
          size={18}
        />
        <Text className="font-helvetica-bold text-[16px] text-text-primary">
          Refer
        </Text>
      </Pressable>
    </View>
  );
}
