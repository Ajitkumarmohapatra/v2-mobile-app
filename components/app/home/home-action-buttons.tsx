import { Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { startNewSip as startNewSipFlow } from '@/lib/wealth/sip-navigation';

function startNewSip(): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_INVEST_MORE, {
    source_is_primary: true,
  });
  startNewSipFlow();
}

/** Invest more + Refer CTAs (`5723:20730`). */
export function HomeActionButtons() {
  return (
    <View className="w-full flex-[3] flex-row gap-space-8">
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
        variant="outline"
        onPress={startNewSip}
      >
        🎁 Refer
      </Button>
    </View>
  );
}
