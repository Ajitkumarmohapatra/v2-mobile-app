import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Numerals } from '@/components/ui-v2/numerals';
import { Stepper } from '@/components/ui-v2/stepper';
import { cn } from '@/lib/utils';
import { SIP_SETUP_STEPS } from '@/lib/wealth/sip-stage';
import { Pressable, Text, View } from 'react-native';
import type { HomeSipItem, HomeSipStatusTone } from './sip-basket-card';

/** Card surface per tone. The border is what separates it from a live card. */
const SURFACE: Record<HomeSipStatusTone, string> = {
  success: 'border-semantic-success/40 bg-semantic-succ-bg',
  warning: 'border-semantic-warning/40 bg-semantic-warn-bg',
  danger: 'border-semantic-error/40 bg-semantic-error-bg',
  muted: 'border-border bg-bg-card',
};

/** Fill and label colour of the action pill. Unused by `muted`, which has none. */
const ACTION: Record<HomeSipStatusTone, { fill: string; label: string }> = {
  success: { fill: 'bg-semantic-success', label: 'text-neutrals-black' },
  warning: { fill: 'bg-semantic-warning', label: 'text-neutrals-black' },
  danger: { fill: 'bg-semantic-error', label: 'text-neutrals-white' },
  muted: { fill: 'bg-bg-chip', label: 'text-text-secondary' },
};

/** Progress bar and its step count, in the tone of the card they sit on. */
const PROGRESS: Record<
  HomeSipStatusTone,
  { fill: string; track: string; text: string }
> = {
  success: {
    fill: 'bg-semantic-success',
    track: 'bg-semantic-success/20',
    text: 'text-semantic-success',
  },
  warning: {
    fill: 'bg-semantic-warning',
    track: 'bg-semantic-warning/20',
    text: 'text-semantic-warning',
  },
  danger: {
    fill: 'bg-semantic-error',
    track: 'bg-semantic-error/20',
    text: 'text-semantic-error',
  },
  muted: {
    fill: 'bg-text-secondary',
    track: 'bg-bg-elevated',
    text: 'text-text-secondary',
  },
};

const ACTION_BOX =
  'min-h-control-compact shrink-0 flex-row items-center justify-center rounded-pill px-4 py-2';

/**
 * The card's one call to action, wearing the tone's fill.
 *
 * Its own pressable rather than the shared `Button`: that button states
 * `rounded-button` in its base class, and a radius passed beside it survives
 * `cn` — neither name is a radius tailwind-merge recognises, so both reach
 * NativeWind and which one lands is left to stylesheet order. A pill is the
 * shape here, so the shape is stated once.
 *
 * Without an `onPress` of its own it is drawn, not pressed: the card around it
 * already goes to the same place, and a second pressable inside that one buys
 * nothing while nesting a `<button>` in a `<button>` on web.
 */
function SetupAction({
  label,
  tone,
  onPress,
}: {
  label: string;
  tone: HomeSipStatusTone;
  onPress?: () => void;
}) {
  const style = ACTION[tone];
  const content = (
    <Text
      className={cn(
        'font-mulish-bold text-mobile-secondary-text leading-[150%]',
        style.label,
      )}
      numberOfLines={1}
    >
      {label}
    </Text>
  );

  if (!onPress) {
    return <View className={cn(ACTION_BOX, style.fill)}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      className={cn(ACTION_BOX, style.fill, 'active:opacity-90')}
      onPress={onPress}
    >
      {content}
    </Pressable>
  );
}

/**
 * The same words as the action, when there is no action to take.
 *
 * `consent_verified` and any status this build does not recognise leave the
 * user nothing to do — the order is with the exchange. A button there would
 * offer a step that does not exist, so the state is stated as a chip and the
 * card itself stays the way into the order.
 */
function SetupStatus({
  label,
  tone,
}: {
  label: string;
  tone: HomeSipStatusTone;
}) {
  const style = ACTION[tone];

  return (
    <View className={cn('shrink-0 rounded-pill px-3 py-1', style.fill)}>
      <Text
        className={cn('text-mobile-chip-text leading-[120%]', style.label)}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * A SIP still being set up, as the Invest dashboard and the investment list
 * both draw it.
 *
 * The same row as `SipBasketCard` — same mark, same name, same amount line —
 * on the tone's own surface, and with the button saying the one thing left to
 * do in place of a chip naming the state the order is stuck in. A status word
 * tells the user where the order sits; the button tells them how to move it,
 * which on an unfinished setup is the only fact worth a tap target. The bar
 * under it says how much of the setup is already behind them, so a card that
 * asks for a fourth thing does not read like the first.
 */
export function SipSetupCard({
  item,
  className,
  onPress,
  onAction,
}: {
  item: HomeSipItem;
  className?: string;
  onPress?: () => void;
  /**
   * Only for a button that must go somewhere the card itself does not. Left
   * out, the pill is drawn and the card carries the tap — which is the whole
   * card as one target, rather than a button competing with the row it sits in.
   */
  onAction?: () => void;
}) {
  const setup = item.setup ?? null;
  const tone = setup?.tone ?? 'muted';
  const step = setup?.step ?? null;
  const progress = PROGRESS[tone];

  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        'w-full gap-3 rounded-xl border p-4',
        SURFACE[tone],
        onPress && 'active:opacity-90',
        className,
      )}
      disabled={!onPress}
      onPress={onPress}
    >
      <View className="w-full flex-row items-center gap-4">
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
          <Text
            className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            <Numerals>{`${item.amount} · ${item.cadence.toLowerCase()}`}</Numerals>
          </Text>
        </View>

        {setup == null ? null : tone === 'muted' ? (
          <SetupStatus label={setup.label} tone={tone} />
        ) : (
          <SetupAction label={setup.label} tone={tone} onPress={onAction} />
        )}
      </View>

      {step == null ? null : (
        <View className="w-full flex-row items-center gap-3">
          <Stepper
            activeClassName={progress.fill}
            className="min-w-0 flex-1"
            currentStep={step - 1}
            totalSteps={SIP_SETUP_STEPS}
            trackClassName={progress.track}
          />
          <Text
            className={cn(
              'shrink-0 font-mulish text-mobile-tertiary-text leading-[150%]',
              progress.text,
            )}
            numberOfLines={1}
          >
            <Numerals>{`Step ${step} of ${SIP_SETUP_STEPS}`}</Numerals>
          </Text>
        </View>
      )}
    </Pressable>
  );
}
