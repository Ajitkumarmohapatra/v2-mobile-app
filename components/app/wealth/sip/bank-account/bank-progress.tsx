import InvestmentFailedBadge from '@/assets/images/wealth/investment-failed-badge.svg';
import { Badge } from '@/components/ui-v2/badge';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { Image } from '@/components/ui-v2/nativewind-image';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { cn } from '@/lib/utils';
import {
  Check,
  Info,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { Text, View } from 'react-native';

const SUCCESS_BADGE = remoteImageSource(RemoteImage.InvestmentSuccessBadge);

export type BankNoteTone = 'neutral' | 'info' | 'error';

const NOTE_ICON: Record<BankNoteTone, LucideIcon> = {
  neutral: Info,
  info: Info,
  error: TriangleAlert,
};

const NOTE_CONTAINER: Record<BankNoteTone, string | undefined> = {
  neutral: undefined,
  info: 'rounded-xl bg-semantic-info-bg p-3',
  error: 'rounded-xl bg-semantic-error-bg p-3',
};

const NOTE_TEXT: Record<BankNoteTone, string> = {
  neutral: 'text-text-secondary',
  info: 'text-semantic-info',
  error: 'text-semantic-error',
};

export function BankNote({
  children,
  info = false,
  tone,
}: {
  children: string;
  /** Legacy alias for `tone="info"`. */
  info?: boolean;
  tone?: BankNoteTone;
}) {
  const resolved: BankNoteTone = tone ?? (info ? 'info' : 'neutral');
  return (
    <View
      className={cn(
        'w-full flex-row items-start gap-3',
        NOTE_CONTAINER[resolved],
      )}
    >
      <NativeWindLucideIcon
        icon={NOTE_ICON[resolved]}
        size={20}
        className={NOTE_TEXT[resolved]}
      />
      <Text
        className={cn(
          'min-w-0 flex-1 font-mulish text-mobile-secondary-text leading-[150%]',
          NOTE_TEXT[resolved],
        )}
      >
        <Numerals>{children}</Numerals>
      </Text>
    </View>
  );
}

/** px — the inline mark, sized to sit on one line of a heading. */
const INLINE_BADGE_SIZE = 36;
const HERO_BADGE_SIZE = 128;

export function BankVerdictBadge({
  failed = false,
  variant = 'hero',
}: {
  failed?: boolean;
  variant?: 'hero' | 'inline';
}) {
  const size = variant === 'inline' ? INLINE_BADGE_SIZE : HERO_BADGE_SIZE;
  const artwork = failed ? (
    <InvestmentFailedBadge width={size} height={size} />
  ) : (
    <Image
      source={SUCCESS_BADGE}
      contentFit="contain"
      style={{ width: size, height: size }}
    />
  );

  if (variant === 'inline') return artwork;
  return <View className="w-full items-center py-4">{artwork}</View>;
}

/** px — the step marker's footprint, matching `size-7`. */
const MARKER_SIZE = 28;

type StepState = 'done' | 'pending' | 'next' | 'failed';
type BankVerdict = 'pending' | 'success' | 'failed';
interface BankStep {
  title: string;
  description: string;
  state: StepState;
  badge?: string;
  names?: { pan: string; bank: string };
}

/** The investing partner's reason for a failed verification, shown on the failed step. */
export interface BankProgressFailure {
  message: string;
  nameOnPan?: string | null;
  nameAtBank?: string | null;
}

function bankConfirmation(
  mode: 'fetch' | 'manual',
  verdict: BankVerdict,
  failure?: BankProgressFailure,
): Pick<BankStep, 'title' | 'description'> {
  if (verdict === 'success') {
    return {
      title: 'Bank confirmed',
      description: 'Your bank account is fetched successfully!',
    };
  }
  if (verdict === 'failed') {
    if (failure?.message.trim()) {
      return {
        title:
          mode === 'fetch'
            ? 'Failed to fetch bank account'
            : 'Bank account not verified',
        description: failure.message.trim(),
      };
    }
    return mode === 'fetch'
      ? {
          title: 'Failed to fetch bank account',
          description:
            'Any amount deducted will be refunded to your bank account in 48 hrs.',
        }
      : {
          title: 'Bank account not verified',
          description: "We couldn't verify this account with your bank.",
        };
  }
  return {
    title: 'Waiting for bank confirmation',
    description:
      mode === 'fetch'
        ? "We'll update this as soon as you pay ₹1 in your UPI app."
        : 'We are verifying details with your bank.',
  };
}

function NameRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-baseline justify-between gap-3">
      <Text className="shrink-0 font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      <Text
        className="min-w-0 flex-1 text-right font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-primary"
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

export function BankProgress({
  mode,
  verdict = 'pending',
  autopay = true,
  contribution,
  nextStep,
  failure,
}: {
  mode: 'fetch' | 'manual' | 'mandate';
  verdict?: BankVerdict;
  autopay?: boolean;
  contribution?: string;
  nextStep?: 'details' | 'setup';
  failure?: BankProgressFailure;
}) {
  const success = verdict === 'success';
  const failed = verdict === 'failed';
  const outcome: StepState = success ? 'done' : failed ? 'failed' : 'pending';
  const badge = success ? undefined : failed ? 'Failed' : 'Pending';
  const steps: BankStep[] =
    mode !== 'mandate'
      ? [
          {
            title:
              mode === 'fetch'
                ? '₹1 request sent for bank fetch'
                : 'Details fetched',
            description:
              mode === 'fetch'
                ? 'Payment initiated successfully!'
                : 'Bank details submitted.',
            state: 'done',
          },
          {
            ...bankConfirmation(mode, verdict, failure),
            state: outcome,
            badge,
            names:
              failed && failure?.nameOnPan && failure?.nameAtBank
                ? { pan: failure.nameOnPan, bank: failure.nameAtBank }
                : undefined,
          },
          ...(autopay
            ? [
                {
                  title: success ? '₹1 UPI AutoPay setup' : 'UPI AutoPay',
                  description: success
                    ? 'Pay ₹1 to setup AutoPay for your investments'
                    : 'Coming next',
                  state: 'next' as const,
                  badge: success ? 'Next' : undefined,
                },
              ]
            : []),
        ]
      : [
          {
            title: 'Bank account linked',
            description: 'Bank account linked and verified.',
            state: 'done',
          },
          {
            title: '₹1 request sent for AutoPay',
            description: 'Payment initiated successfully',
            state: 'done',
          },
          {
            title: 'UPI AutoPay confirmation',
            description: success
              ? `AutoPay${contribution ? ` for ${contribution}` : ''} setup successfully.`
              : failed
                ? 'Any amount deducted will be credited to your bank account in 48 hrs'
                : 'Waiting for UPI AutoPay confirmation…',
            state: outcome,
            badge,
          },
          ...(success && nextStep
            ? [
                {
                  title:
                    nextStep === 'details'
                      ? 'Fill additional details'
                      : 'Confirm SIP setup',
                  description:
                    nextStep === 'details'
                      ? 'Additional details required for your KYC.'
                      : 'Complete the remaining checks and confirm with OTP.',
                  state: 'next' as const,
                  badge: 'Next',
                },
              ]
            : []),
        ];
  return (
    <View className="w-full gap-4 rounded-xl border border-border-subtle bg-bg-card p-4">
      {steps.map((step, index) => (
        <View key={step.title} className="flex-row gap-4">
          <View className="w-7 items-center">
            {index < steps.length - 1 ? (
              <View
                className={cn(
                  'absolute bottom-[-16px] top-7 w-px',
                  step.state === 'done'
                    ? 'bg-brand-secondary'
                    : 'bg-border-strong',
                )}
              />
            ) : null}
            {step.state === 'pending' ? (
              <LoadingSpinner
                size={MARKER_SIZE}
                accessibilityLabel={`${step.title} in progress`}
              />
            ) : (
              <View
                className={cn(
                  'size-7 items-center justify-center rounded-full border-2',
                  step.state === 'done' &&
                    'border-brand-secondary bg-brand-secondary',
                  step.state === 'failed' &&
                    'border-semantic-error bg-semantic-error-bg',
                  step.state === 'next' && 'border-border-strong bg-bg-card',
                )}
              >
                {step.state === 'done' ? (
                  <NativeWindLucideIcon
                    icon={Check}
                    size={16}
                    className="text-neutrals-white"
                  />
                ) : null}
                {step.state === 'failed' ? (
                  <NativeWindLucideIcon
                    icon={X}
                    size={16}
                    className="text-semantic-error"
                  />
                ) : null}
              </View>
            )}
          </View>
          <View className="min-w-0 flex-1 gap-1 pb-2">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="shrink font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                <Numerals>{step.title}</Numerals>
              </Text>
              {step.badge ? (
                <Badge
                  size="xs"
                  variant={
                    step.state === 'failed'
                      ? 'destructive'
                      : step.state === 'next'
                        ? 'secondary'
                        : 'warning'
                  }
                  className={
                    step.state === 'failed' ? 'bg-semantic-error-bg' : undefined
                  }
                  textClassName={
                    step.state === 'failed' ? 'text-semantic-error' : undefined
                  }
                >
                  {step.badge}
                </Badge>
              ) : null}
            </View>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              <Numerals>{step.description}</Numerals>
            </Text>
            {step.names ? (
              <View className="mt-1 gap-1 rounded-lg bg-bg-surface-alt p-3">
                <NameRow label="Name on PAN" value={step.names.pan} />
                <NameRow label="Name at bank" value={step.names.bank} />
              </View>
            ) : null}
          </View>
        </View>
      ))}
      {mode === 'mandate' && verdict === 'pending' ? (
        <BankNote>
          If you have completed the payment, check status again. Otherwise,
          retry UPI AutoPay.
        </BankNote>
      ) : null}
    </View>
  );
}
