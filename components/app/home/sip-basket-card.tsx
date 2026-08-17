import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

export type HomeSipStatusTone = 'success' | 'warning' | 'danger' | 'muted';

/** The step line beside the instalment. Styled from the same tones as the chip. */
export type HomeSipSetup = {
  label: string;
  tone: HomeSipStatusTone;
  onResume?: () => void;
};

export type HomeSipItem = {
  id: string;
  name: string;
  amount: string;
  cadence: string;
  value?: string;
  returns?: string;
  status?: { label: string; tone: HomeSipStatusTone };
  setup?: HomeSipSetup;
};

const PILL: Record<HomeSipStatusTone, { box: string; text: string }> = {
  success: {
    box: 'border-semantic-success bg-semantic-succ-bg',
    text: 'text-semantic-success',
  },
  warning: {
    box: 'border-semantic-warning bg-semantic-warn-bg',
    text: 'text-semantic-warning',
  },
  danger: {
    box: 'border-semantic-error bg-semantic-error-bg',
    text: 'text-semantic-error',
  },
  muted: { box: 'border-border bg-bg-chip', text: 'text-text-secondary' },
};

const SETUP_TEXT: Record<HomeSipStatusTone, string> = {
  success: 'text-semantic-success',
  warning: 'text-semantic-warning',
  danger: 'text-semantic-error',
  muted: 'text-text-secondary',
};

function MetaDivider() {
  return <View className="h-5 w-px bg-border" />;
}

export function SipBasketCard({
  item,
  className,
  onPress,
}: {
  item: HomeSipItem;
  className?: string;
  onPress?: () => void;
}) {
  const chip = item.status ?? null;
  const chipStyle = chip ? PILL[chip.tone] : null;
  const setup =
    item.setup && item.setup.label !== chip?.label ? item.setup : null;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'w-full flex-row items-center gap-4  rounded-xl  bg-bg-card p-4',
        className,
      )}
    >
      <View className="aspect-square h-fit rounded-full border border-text-highlighted-text p-1">
        <FundLogo fundName={item.name} size="md" />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {item.name}
        </Text>
        <View className="min-w-0 flex-row items-center gap-1">
          <Text
            className="shrink-0 font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            <Numerals>{item.amount}</Numerals>
          </Text>
          <MetaDivider />
          <Text
            className="shrink-0 font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            {item.cadence.toLowerCase()}
          </Text>
          {setup ? (
            <>
              <MetaDivider />
              <Text
                className={cn(
                  'min-w-0 flex-1 font-mulish text-mobile-tertiary-text leading-[150%]',
                  SETUP_TEXT[setup.tone],
                )}
                numberOfLines={1}
              >
                {setup.label}
              </Text>
            </>
          ) : null}
        </View>
      </View>

      {item.value || (chip && chipStyle) ? (
        <View className="items-end gap-1">
          {item.value ? (
            <Text
              className="text-right font-mulish-bold text-mobile-body-text leading-[150%] text-text-highlighted-text"
              numberOfLines={1}
            >
              {item.value}
            </Text>
          ) : null}
          {chip && chipStyle ? (
            <View
              className={cn(
                'shrink-0 rounded-pill border px-3 py-1',
                chipStyle.box,
              )}
            >
              <Text
                className={cn(
                  'text-mobile-chip-text leading-[120%]',
                  chipStyle.text,
                )}
                numberOfLines={1}
              >
                {chip.label}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}
