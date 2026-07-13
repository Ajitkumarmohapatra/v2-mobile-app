import { View } from 'react-native';

import { cn } from '@/lib/utils';

export interface StepperProps {
  /** Active step (1-indexed). Segments `1…currentStep` are filled. */
  currentStep: number;
  /** Total segments. */
  totalSteps?: number;
  className?: string;
}

/** Signup progress bar — N segments, `1…currentStep` filled. */
export function Stepper({
  currentStep,
  totalSteps = 4,
  className,
}: StepperProps) {
  const safeTotal = Math.max(1, totalSteps);
  const filledThrough = Math.min(Math.max(currentStep, 0), safeTotal);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: safeTotal, now: filledThrough }}
      className={cn('w-full flex-row gap-space-4', className)}
    >
      {Array.from({ length: safeTotal }, (_, index) => (
        <View
          key={index}
          className="h-1 min-w-0 flex-1 overflow-hidden rounded-pill bg-bg-elevated"
        >
          {index < filledThrough ? (
            <View className="h-full w-full rounded-pill bg-brand-stepper" />
          ) : null}
        </View>
      ))}
    </View>
  );
}
