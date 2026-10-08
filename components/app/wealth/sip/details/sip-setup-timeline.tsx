import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';
import type { SipStageModel } from '@/lib/wealth/sip-stage';
import { Check } from 'lucide-react-native';
import { Text, View } from 'react-native';

export const SIP_DETAILS_SETUP_STEPS = 5;

/** Presentation adds the saved amount before the resolver's bank step. */
export function sipDetailsSetupStep(stage: SipStageModel): number {
  switch (stage.stage) {
    case 'bank':
      return 2;
    case 'mandate':
      return 3;
    case 'consent':
      return 4;
    case 'activating':
      // KYC review is still part of confirmation, not completed confirmation.
      return stage.label === 'Waiting for KYC approval' ? 4 : 5;
    case 'payment':
    case 'live':
      return 5;
    default:
      return 1;
  }
}

export function SipSetupTimeline({ stage }: { stage: SipStageModel }) {
  const currentStep = sipDetailsSetupStep(stage);
  const steps = [
    { pending: 'Select SIP amount', completed: 'Amount selected' },
    { pending: 'Link your bank', completed: 'Bank linked' },
    { pending: 'Approve AutoPay', completed: 'AutoPay approved' },
    { pending: 'Confirm your SIP', completed: 'SIP confirmed' },
    { pending: 'SIP activation pending', completed: 'SIP active' },
  ];
  return (
    <View className="w-full">
      {steps.map((step, index) => {
        const number = index + 1;
        const completed = number < currentStep || stage.stage === 'live';
        const current = !completed && number === currentStep;
        const label = completed ? step.completed : step.pending;
        return (
          <View key={step.pending} className="w-full flex-row gap-3">
            <View className="w-7 items-center">
              <View
                className={cn(
                  'size-7 items-center justify-center rounded-full border-2',
                  completed
                    ? 'border-semantic-success bg-semantic-success'
                    : current
                      ? 'border-semantic-warning bg-semantic-warn-bg'
                      : 'border-border bg-bg-card',
                )}
              >
                {completed ? (
                  <NativeWindLucideIcon
                    icon={Check}
                    size={16}
                    className="text-neutrals-white"
                  />
                ) : (
                  <Text
                    className={cn(
                      'font-mulish-bold text-mobile-secondary-text',
                      current ? 'text-semantic-warning' : 'text-text-secondary',
                    )}
                  >
                    {number}
                  </Text>
                )}
              </View>
              {index < steps.length - 1 ? (
                <View className="h-5 w-px bg-border" />
              ) : null}
            </View>
            <View className="min-w-0 flex-1 justify-start pt-0.5">
              <Text
                className={cn(
                  'font-mulish-bold text-mobile-body-text leading-[150%]',
                  current ? 'text-semantic-warning' : 'text-text-primary',
                )}
              >
                {label}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
