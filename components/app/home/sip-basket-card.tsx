import { ChevronRight, TrendingUp } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { FundPartnerLogos } from '@/components/app/wealth/sip/fund-partner-logos';
import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

export type HomeSipStatusTone = 'success' | 'warning' | 'danger' | 'muted';

/**
 * Setup progress for a SIP that is not live yet. Exactly one status is
 * prominent: completed steps are conveyed by the muted step counter, never as
 * additional chips competing with the current one.
 */
export type HomeSipSetup = {
  label: string;
  subtext: string;
  tone: 'action' | 'progress' | 'danger';
  step: number;
  totalSteps: number;
  ctaLabel: string | null;
  onResume?: () => void;
  resuming?: boolean;
  resumeError?: string;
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

const SETUP_CHIP: Record<HomeSipSetup['tone'], { box: string; text: string }> =
  {
    action: { box: 'bg-semantic-warn-bg', text: 'text-semantic-warning' },
    progress: { box: 'bg-bg-chip', text: 'text-text-secondary' },
    danger: { box: 'bg-semantic-error-bg', text: 'text-semantic-error' },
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

  return (
    <View className={cn('w-full bg-bg-card', className)}>
      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center gap-space-8 p-space-12"
        disabled={!onPress}
        onPress={onPress}
      >
        <FundPartnerLogos size={16} />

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
            <View className="flex-row items-center gap-space-8">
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

      {setup ? <SipSetupSection setup={setup} /> : null}
    </View>
  );
}

/**
 * The setup block for a pending SIP: one prominent stage, a plain-language
 * explanation, the muted progress counter, and the single next action.
 */
function SipSetupSection({ setup }: { setup: HomeSipSetup }) {
  const chip = SETUP_CHIP[setup.tone];
  const showCta = Boolean(setup.ctaLabel && setup.onResume);

  return (
    <View className="w-full gap-space-8 border-t-[0.5px] border-border px-space-12 pb-space-12 pt-space-8">
      <View className="w-full flex-row items-center gap-space-8">
        <View
          className={cn(
            'shrink rounded-small-card px-space-8 py-0.5',
            chip.box,
          )}
        >
          <Text
            className={cn(
              'font-helvetica-bold text-[10px] leading-[100%]',
              chip.text,
            )}
            numberOfLines={2}
          >
            {setup.label}
          </Text>
        </View>
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-secondary',
          })}
        >
          Step {setup.step} of {setup.totalSteps}
        </Text>
      </View>

      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {setup.subtext}
      </Text>

      {setup.resumeError ? (
        <Text className="text-xs text-semantic-error">{setup.resumeError}</Text>
      ) : null}

      {showCta ? (
        <Button
          accessibilityLabel={`${setup.ctaLabel}. ${setup.label}.`}
          size="sm"
          status={setup.resuming ? 'loading' : 'default'}
          widthStyle="fit"
          onPress={setup.onResume}
        >
          {setup.ctaLabel}
        </Button>
      ) : null}
    </View>
  );
}
