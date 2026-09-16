import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Numerals } from '@/components/ui-v2/numerals';
import { Stepper } from '@/components/ui-v2/stepper';
import { cn } from '@/lib/utils';
import { SIP_SETUP_STEPS } from '@/lib/wealth/sip-stage';
import { Pressable, Text, View } from 'react-native';
import type { HomeSipItem, HomeSipStatusTone } from './sip-basket-card';

export type SipSetupCardVariant = 'card' | 'row';

const CONTAINER: Record<SipSetupCardVariant, string> = {
  card: 'rounded-xl border p-3',
  row: 'py-3',
};

const SURFACE: Record<HomeSipStatusTone, string> = {
  info: 'border-semantic-info bg-semantic-info-bg',
  success: 'border-semantic-success/40 bg-semantic-succ-bg',
  warning: 'border-semantic-warning/40 bg-semantic-warn-bg',
  danger: 'border-semantic-error/40 bg-semantic-error-bg',
  muted: 'border-border bg-bg-card',
};

const ACTION: Record<HomeSipStatusTone, { fill: string; label: string }> = {
  info: { fill: 'bg-semantic-info', label: 'text-bg-card' },
  success: { fill: 'bg-semantic-success', label: 'text-bg-card' },
  warning: { fill: 'bg-semantic-warning', label: 'text-bg-card' },
  danger: { fill: 'bg-semantic-error', label: 'text-bg-card' },
  muted: { fill: 'bg-bg-chip', label: 'text-text-secondary' },
};

const PROGRESS: Record<
  HomeSipStatusTone,
  { fill: string; track: string; text: string }
> = {
  info: {
    fill: 'bg-semantic-info',
    track: 'bg-semantic-info-bg',
    text: 'text-semantic-info',
  },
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
        'font-mulish-bold text-mobile-tertiary-text leading-[100%] text-neutrals-white',
        style.label,
      )}
      numberOfLines={1}
    >
      {label}
    </Text>
  );

  if (!onPress) {
    return (
      <View
        className={cn(
          'shrink-0 flex-row items-center justify-center rounded-full px-2 py-2.5',
          style.fill,
        )}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        'shrink-0 flex-row items-center justify-center rounded-full px-2 py-2.5',
        style.fill,
        'active:opacity-90',
      )}
      onPress={onPress}
    >
      {content}
    </Pressable>
  );
}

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

export function SipSetupCard({
  item,
  variant = 'card',
  className,
  onPress,
  onAction,
}: {
  item: HomeSipItem;
  variant?: SipSetupCardVariant;
  className?: string;
  onPress?: () => void;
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
        'w-full gap-2',
        CONTAINER[variant],
        variant === 'card' && SURFACE[tone],
        onPress && 'active:opacity-90',
        className,
      )}
      disabled={!onPress}
      onPress={onPress}
    >
      <View className="w-full flex-row items-center gap-4">
        <View className="aspect-square h-fit rounded-full border border-semantic-warning p-1">
          <FundLogo fundName={item.name} size="md" />
        </View>

        <View className="min-w-0 flex-1 gap-0.5">
          <Text
            className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            numberOfLines={1}
          >
            {item.displayName || item.name}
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
