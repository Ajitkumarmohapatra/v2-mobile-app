import InvestmentFailedBadge from '@/assets/images/wealth/investment-failed-badge.svg';
import { Badge } from '@/components/ui-v2/badge';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { Image } from '@/components/ui-v2/nativewind-image';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { cn } from '@/lib/utils';
import { Check, Info, X } from 'lucide-react-native';
import { Text, View } from 'react-native';

const SUCCESS_BADGE = remoteImageSource(RemoteImage.InvestmentSuccessBadge);

export function BankNote({
  children,
  info = false,
}: {
  children: string;
  info?: boolean;
}) {
  return (
    <View
      className={cn(
        'w-full flex-row items-start gap-3',
        info && 'rounded-xl bg-semantic-info-bg p-3',
      )}
    >
      <NativeWindLucideIcon
        icon={Info}
        size={20}
        className={info ? 'text-semantic-info' : 'text-text-secondary'}
      />
      <Text className="min-w-0 flex-1 font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        <Numerals>{children}</Numerals>
      </Text>
    </View>
  );
}

export function BankVerdictBadge({ failed = false }: { failed?: boolean }) {
  return (
    <View className="w-full items-center py-4">
      {failed ? (
        <InvestmentFailedBadge width={128} height={128} />
      ) : (
        <Image
          source={SUCCESS_BADGE}
          contentFit="contain"
          style={{ width: 128, height: 128 }}
        />
      )}
    </View>
  );
}

/** px — the step marker's footprint, matching `size-7`. */
const MARKER_SIZE = 28;

type StepState = 'done' | 'pending' | 'next' | 'failed';
interface BankStep {
  title: string;
  description: string;
  state: StepState;
  badge?: string;
}

export function BankProgress({
  mode,
  verdict = 'pending',
  autopay = true,
  contribution,
}: {
  mode: 'fetch' | 'mandate';
  verdict?: 'pending' | 'success' | 'failed';
  autopay?: boolean;
  contribution?: string;
}) {
  const success = verdict === 'success';
  const failed = verdict === 'failed';
  const outcome: StepState = success ? 'done' : failed ? 'failed' : 'pending';
  const badge = success ? undefined : failed ? 'Failed' : 'Pending';
  const steps: BankStep[] =
    mode === 'fetch'
      ? [
          {
            title: '₹1 request sent for bank fetch',
            description: 'Payment initiated successfully',
            state: 'done',
          },
          {
            title: success
              ? 'Bank confirmed'
              : failed
                ? 'Failed to fetch bank account'
                : 'Waiting for bank confirmation',
            description: success
              ? 'Your bank account is fetched successfully!'
              : failed
                ? 'Any amount deducted will be credited to your bank account in 48 hrs'
                : 'We’ll update this as soon as you pay ₹1',
            state: outcome,
            badge,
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
                ? 'Your bank did not approve AutoPay.'
                : 'Waiting for UPI AutoPay confirmation…',
            state: outcome,
            badge,
          },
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
                  variant={step.state === 'failed' ? 'destructive' : 'warning'}
                >
                  {step.badge}
                </Badge>
              ) : null}
            </View>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              <Numerals>{step.description}</Numerals>
            </Text>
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
