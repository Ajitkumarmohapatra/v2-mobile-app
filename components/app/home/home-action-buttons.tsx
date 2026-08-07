import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { switchHomeScreen } from '@/lib/home/home-navigation';
import { startNewSip as startNewSipFlow } from '@/lib/wealth/sip-navigation';
import { Plus } from 'lucide-react-native';
import { View } from 'react-native';

function startNewSip(): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE, {
    source_is_primary: true,
  });
  startNewSipFlow();
}

function openRewards(): void {
  logEvent(ANALYTICS_EVENT_NAMES.REWARDS_OPENED, { source: 'home_cta' });
  // The same state change the Rewards tab makes — this button sits on Home.
  switchHomeScreen('refer');
}

/** Invest more + Refer CTAs (`5723:20730`). */
export function HomeActionButtons() {
  return (
    <View className="w-full flex-[3] flex-row gap-2">
      <Button
        className="flex-[2]"
        icon={Plus}
        iconPosition="left"
        size="lg"
        widthStyle="fill"
        onPress={startNewSip}
      >
        Invest more
      </Button>
      <Button
        className="flex-[1]"
        iconPosition="left"
        size="lg"
        widthStyle="fill"
        variant="secondary"
        onPress={openRewards}
      >
        🎁 Refer
      </Button>
    </View>
  );
}
