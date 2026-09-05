import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { AppRoute, href } from '@/lib/routes';
import { startNewSip as startNewSipFlow } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';
import { BanknoteArrowDown, Plus } from 'lucide-react-native';
import { View } from 'react-native';

function startNewSip(): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE, {
    source_is_primary: true,
  });
  startNewSipFlow();
}

function openWithdraw(): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_WITHDRAW_OPENED);
  router.push(href(AppRoute.WealthWithdraw));
}

/** Withdraw + Invest more CTAs (`5723:20730`). */
export function HomeActionButtons() {
  return (
    <View className="w-full flex-[2] flex-row gap-2">
      <Button
        iconClassName="text-text-primary"
        textClassName="text-text-primary"
        className="flex-[1] border border-dashed border-border-strong bg-none"
        iconPosition="left"
        icon={BanknoteArrowDown}
        size="md"
        widthStyle="fill"
        variant="custom"
        onPress={openWithdraw}
      >
        Withdraw
      </Button>
      <Button
        className="flex-[1]"
        icon={Plus}
        iconPosition="left"
        size="lg"
        widthStyle="fill"
        onPress={startNewSip}
      >
        Invest
      </Button>
    </View>
  );
}
