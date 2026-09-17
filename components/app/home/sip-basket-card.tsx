import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export type HomeSipStatusTone =
  'success' | 'warning' | 'danger' | 'muted' | 'info';

/** The step line beside the instalment. Styled from the same tones as the chip. */
export type HomeSipSetup = {
  label: string;
  tone: HomeSipStatusTone;
  /**
   * Which of the four `SIP_SETUP_STEPS` the order sits on, or null when its
   * status names no step in that run.
   */
  step: number | null;
  onResume?: () => void;
};

export type HomeSipItem = {
  id: string;
  name: string;
  displayName?: string;
  amount: string;
  cadence: string;
  value?: string;
  /** `Since 16 Sept` / `Invested on 1 Sept` — the subtitle's dated tail. */
  dateNote?: string | null;
  firstPayment?: string | null;
  dateLine?: string | null;
  returns?: string;
  status?: { label: string; tone: HomeSipStatusTone };
  setup?: HomeSipSetup;
};

const PILL: Record<HomeSipStatusTone, { box: string; text: string }> = {
  info: {
    box: 'border-semantic-info bg-semantic-info-bg',
    text: 'text-semantic-info',
  },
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
  info: 'text-semantic-info',
  success: 'text-semantic-success',
  warning: 'text-semantic-warning',
  danger: 'text-semantic-error',
  muted: 'text-text-secondary',
};

/**
 * The card's own call to action, in place of the status chip.
 *
 * A SIP still mid-setup has one thing to do next, so the card says it as a
 * button rather than as a chip naming the state it is stuck in.
 */
export type HomeSipAction = {
  label: string;
  onPress: () => void;
};

function MetaDivider() {
  return <View className="h-5 w-px bg-border" />;
}

export function SipBasketCard({
  item,
  action,
  className,
  onPress,
}: {
  item: HomeSipItem;
  action?: HomeSipAction;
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
          {item.displayName || item.name}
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

      {action ? (
        <Button
          textClassName="text-mobile-secondary-text"
          className="shrink-0 "
          size="xs"
          variant="secondary"
          onPress={action.onPress}
        >
          {action.label}
        </Button>
      ) : (
        <View className="shrink-0 flex-row items-center gap-2">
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
          {onPress ? (
            <NativeWindLucideIcon
              className="text-text-secondary"
              icon={ChevronRight}
              size={18}
            />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}
