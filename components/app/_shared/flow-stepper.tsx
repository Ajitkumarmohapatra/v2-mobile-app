import { Stepper } from '@/components/ui-v2/stepper';
import { useFlowStepper } from '@/hooks/shared';

/**
 * The progress bar for whichever flow the current screen belongs to.
 *
 * The connector between the route and the dumb {@link Stepper}: it asks where
 * the screen sits and renders nothing when the answer is "no flow". Screens
 * never mount this themselves — `PageHeader` does, once, for all of them — so no
 * screen holds a step number, picks a colour, or knows a stepper exists. Same
 * arrangement as `FaqHelpButton`, one layer up.
 */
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
