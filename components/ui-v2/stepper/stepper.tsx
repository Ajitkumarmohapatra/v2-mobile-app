import { cn } from '@/lib/utils';
import { View } from 'react-native';

export interface StepperProps {
  /**
   * The step the user is standing on, 1-indexed.
   *
   * Values past {@link StepperProps.totalSteps} are the finished state — every
   * segment reads as completed and none is current — so a success screen can
   * show a full bar without a special prop.
   */
  currentStep: number;
  /** How many segments the bar has. */
  totalSteps: number;
  className?: string;
}

/** Which of the three token colors a segment wears. */
function segmentClass(index: number, currentIndex: number): string {
  if (index < currentIndex) return 'bg-brand-secondary';
  if (index === currentIndex) return 'bg-brand-accent';
  return 'bg-bg-elevated';
}

/**
 * Flow progress — one segment per step, coloured by position against the
 * current one.
 *
 * Deliberately dumb: it is handed a position and renders it. Nothing here knows
 * about routes, flows or which screen is showing it — that is
 * `resolveStepperPosition`'s job — so the same bar serves onboarding and SIP
 * creation without either flow reaching into it.
 */
export function Stepper({ currentStep, totalSteps, className }: StepperProps) {
  const safeTotal = Math.max(1, Math.floor(totalSteps));
  /*
    Clamped to `safeTotal` rather than `safeTotal - 1`: landing one past the
    last segment is the finished state, and it has to stay reachable so no
    segment is drawn as current. Clamping to the last index instead would leave
    a completed flow showing its final step as still in progress.
  */
  const currentIndex =
    Math.min(Math.max(Math.floor(currentStep), 1), safeTotal + 1) - 1;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: safeTotal,
        now: Math.min(currentIndex + 1, safeTotal),
      }}
      className={cn('w-full flex-row gap-4', className)}
    >
      {Array.from({ length: safeTotal }, (_, index) => (
        <View
          key={index}
          className={cn(
            'h-1 min-w-0 flex-1 rounded-pill',
            segmentClass(index, currentIndex),
          )}
        />
      ))}
    </View>
  );
}
