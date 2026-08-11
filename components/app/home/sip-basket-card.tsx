import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

export type HomeSipStatusTone = 'success' | 'warning' | 'danger' | 'muted';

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
  status?: { label: string; tone: HomeSipStatusTone };
  setup?: HomeSipSetup;
};

const PILL: Record<HomeSipStatusTone, { box: string; text: string }> = {
  success: { box: 'border-semantic-success', text: 'text-semantic-success' },
  warning: { box: 'border-semantic-warning', text: 'text-semantic-warning' },
  danger: { box: 'border-semantic-error', text: 'text-semantic-error' },
  muted: { box: 'border-border', text: 'text-text-secondary' },
};

const PILL_BACKGROUND: Record<HomeSipStatusTone, string> = {
  success: 'bg-semantic-succ-bg',
  warning: 'bg-semantic-warn-bg',
  danger: 'bg-semantic-error-bg',
  muted: 'bg-bg-chip',
};

const SETUP_TEXT: Record<HomeSipSetup['tone'], string> = {
  action: 'text-semantic-warning',
  progress: 'text-text-secondary',
  danger: 'text-semantic-error',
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
  const setup = item.setup;
  const chip = item.status ?? null;
  const chipStyle = chip ? PILL[chip.tone] : null;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'w-full flex-row items-center bg-bg-card',
        setup ? 'gap-4 p-4' : 'gap-3 p-3',
        className,
      )}
    >
      <View className="aspect-square h-fit rounded-full border border-text-highlighted-text p-1">
        <FundLogo fundName={item.name} size="md" />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className={cn(
            'leading-[150%] text-text-primary',
            setup
              ? 'font-mulish text-mobile-heading-3'
              : 'font-mulish-bold text-mobile-body-text',
          )}
          numberOfLines={setup ? 1 : 2}
        >
          {item.name}
        </Text>
        <View className="min-w-0 flex-row items-center gap-2">
          <Text
            className="shrink-0 font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            <Numerals>{`${item.amount} · ${item.cadence.toLowerCase()}`}</Numerals>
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
                'shrink-0 rounded-pill border',
                setup ? 'px-3 py-1' : 'px-2 py-0.5',
                chipStyle.box,
                setup && PILL_BACKGROUND[chip.tone],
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
