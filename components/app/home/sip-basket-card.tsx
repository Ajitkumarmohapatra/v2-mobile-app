import { ChevronRight, TrendingUp } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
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
  return <View className="h-3 w-px bg-border" />;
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
  // While a SIP is still being set up, its stage is the status — a second
  // chip alongside it would just compete for attention.
  const chip = !setup && item.status ? STATUS_CHIP[item.status.tone] : null;
  const setupTone = setup ? SETUP_TONE[setup.tone] : null;

  return (
    <View className={cn('w-full bg-bg-card', className)}>
      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center gap-space-8 p-space-12"
        disabled={!onPress}
        onPress={onPress}
      >
        <FundLogo fundName={item.name} size={20} />

        <View className="min-w-0 flex-1 gap-0.5">
          <View className="w-full flex-row items-center justify-between gap-space-8">
            <Text
              className={cn(
                'min-w-0 flex-1 font-helvetica-bold',
                textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-primary',
                }),
              )}
              numberOfLines={1}
            >
              {item.name}
            </Text>
            {item.value ? (
              <Text
                className={cn(
                  'font-helvetica-bold',
                  textStyleClassName(mobileTextStyles.body, {
                    colorClass: 'text-text-primary',
                  }),
                )}
              >
                {item.value}
              </Text>
            ) : null}
          </View>

          <View className="w-full flex-row items-center justify-between">
            <View className="min-w-0 flex-1 flex-row items-center gap-space-8">
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {item.amount}
              </Text>
              <MetaDivider />
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {item.cadence}
              </Text>
              {setup && setupTone ? (
                <>
                  <MetaDivider />
                  <View className="flex-row items-center gap-1">
                    <View
                      className={cn('h-1.5 w-1.5 rounded-full', setupTone.dot)}
                    />
                    <Text
                      className={cn(
                        'font-helvetica-bold',
                        textStyleClassName(mobileTextStyles.tertiary, {
                          colorClass: setupTone.text,
                        }),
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
                  <View
                    className={cn('rounded-small-card px-space-8', chip.box)}
                  >
                    <Text
                      className={cn('text-[8px] leading-[100%]', chip.text)}
                    >
                      {item.status.label}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>

            {item.returns ? (
              <View className="flex-row items-center gap-1 rounded-[20px] bg-bg-page px-1 py-0.5">
                <NativeWindLucideIcon
                  className="text-brand-decorative"
                  icon={TrendingUp}
                  size={10}
                />
                <Text className="text-[10px] leading-[100%] text-brand-decorative">
                  {item.returns}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {showChevron ? (
          <NativeWindLucideIcon
            className="text-text-secondary"
            icon={ChevronRight}
            size={18}
          />
        ) : null}
      </Pressable>
    </View>
  );
}
