import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';

export type HomeSipStatusTone = 'success' | 'warning' | 'danger' | 'muted';

/**
 * Setup state for a SIP that is not live yet. Only the current stage is shown —
 * a dot and its label in the card's meta row. Tapping the card opens the order,
 * which is where the next step is actually taken.
 */
export type HomeSipSetup = {
  label: string;
  tone: 'action' | 'progress' | 'danger';
  onResume?: () => void;
};

export type HomeSipItem = {
  id: string;
  name: string;
  amount: string;
  cadence: string;
  value?: string;
  returns?: string;
  /** Per-order status chip. Omitted when the SIP is simply live. */
  status?: { label: string; tone: HomeSipStatusTone };
  /** Present only while the SIP is still being set up. */
  setup?: HomeSipSetup;
};

const STATUS_CHIP: Record<HomeSipStatusTone, { box: string; text: string }> = {
  warning: { box: 'bg-semantic-warn-bg', text: 'text-semantic-warning' },
  success: { box: 'bg-semantic-succ-bg', text: 'text-semantic-success' },
  danger: { box: 'bg-semantic-error-bg', text: 'text-semantic-error' },
  muted: { box: 'bg-bg-chip', text: 'text-text-secondary' },
};

const SETUP_TONE: Record<HomeSipSetup['tone'], { dot: string; text: string }> =
  {
    action: { dot: 'bg-semantic-warning', text: 'text-semantic-warning' },
    progress: { dot: 'bg-text-secondary', text: 'text-text-secondary' },
    danger: { dot: 'bg-semantic-error', text: 'text-semantic-error' },
  };

function MetaDivider() {
  return <View className="h-4 w-px bg-text-secondary" />;
}

export function SipBasketCard({
  item,
  showChevron = false,
  className,
  onPress,
}: {
  item: HomeSipItem;
  showChevron?: boolean;
  className?: string;
  onPress?: () => void;
}) {
  const setup = item.setup;
  const chip = !setup && item.status ? STATUS_CHIP[item.status.tone] : null;
  const setupTone = setup ? SETUP_TONE[setup.tone] : null;

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      className={cn('w-full bg-bg-card', className)}
    >
      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center gap-2 p-3"
        disabled={!onPress}
        onPress={onPress}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-4">
          <View className="aspect-square h-fit rounded-full border border-text-highlighted-text p-1">
            <FundLogo fundName={item.name} size="md" />
          </View>
          <View className="w-full flex-1 items-center justify-between gap-1">
            <Text
              numberOfLines={2}
              className="min-w-0 flex-1 font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            >
              {item.name}
            </Text>

            <View className="w-full flex-row items-center justify-between">
              <View className="min-w-0 flex-1 flex-row items-center gap-2">
                <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                  {item.amount}
                </Text>
                <MetaDivider />
                <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                  <Numerals>{item.cadence}</Numerals>
                </Text>
                {setup && setupTone ? (
                  <>
                    <MetaDivider />
                    <View className="flex-row items-center gap-1">
                      <View
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          setupTone.dot,
                        )}
                      />
                      <Text
                        className={cn(
                          'font-mulish-bold text-mobile-tertiary-text leading-[150%]',
                          setupTone.text,
                        )}
                        numberOfLines={1}
                      >
                        {setup.label}
                      </Text>
                    </View>
                  </>
                ) : null}
                {item.status && chip ? (
                  <>
                    <MetaDivider />
                    <View className={cn('rounded-small-card px-2', chip.box)}>
                      <Text
                        className={cn(
                          'text-mobile-chip-text leading-[120%]',
                          chip.text,
                        )}
                      >
                        {item.status.label}
                      </Text>
                    </View>
                  </>
                ) : null}
              </View>
            </View>
          </View>
          {item.value ? (
            <Text className="text-right font-mulish-bold text-mobile-body-text leading-[150%] text-text-highlighted-text">
              {item.value}
            </Text>
          ) : null}
        </View>

        {showChevron ? (
          <NativeWindLucideIcon
            className="text-text-secondary"
            icon={ChevronRight}
            size={18}
          />
        ) : null}
      </Pressable>
    </Pressable>
  );
}
