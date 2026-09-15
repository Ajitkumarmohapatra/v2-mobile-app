import { useFlowStepper } from '@/hooks/shared';
import { cn } from '@/lib/utils';
import { Text } from 'react-native';

export function FlowStepper({ className }: { className?: string }) {
  const position = useFlowStepper();
  if (!position) return null;

  return (
    <Text
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: position.totalSteps,
        now: position.currentStep,
        text: `Step ${position.currentStep} of ${position.totalSteps}`,
      }}
      className={cn(
        'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary',
        className,
      )}
      numberOfLines={1}
    >
      step {position.currentStep} of {position.totalSteps}
    </Text>
  );
}
