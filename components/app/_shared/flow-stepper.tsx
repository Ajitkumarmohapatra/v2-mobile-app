import { Stepper } from '@/components/ui-v2/stepper';
import { useFlowStepper } from '@/hooks/shared';

export function FlowStepper({ className }: { className?: string }) {
  const position = useFlowStepper();
  if (!position) return null;

  return (
    <Stepper
      className={className}
      currentStep={position.currentStep}
      totalSteps={position.totalSteps}
    />
  );
}
