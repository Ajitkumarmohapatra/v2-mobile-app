import { cn } from '@/lib/utils';
import { View } from 'react-native';

/** BM Design `Stepper` — 4-segment progress bar (`Step no.` 1–4). */
export interface StepperProps {
  /** Active step (1-indexed). Segments `1…currentStep` are filled. */
  currentStep: number;
  /** Total segments — default `4` per BM Design. */
  totalSteps?: number;
  className?: string;
}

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
      accessibilityValue={{
        min: 0,
        max: safeTotal,
        now: filledThrough,
      }}
      className={cn('w-full flex-row gap-space-4', className)}
    >
      {Array.from({ length: safeTotal }, (_, index) => {
        const isFilled = index < filledThrough;

        return (
          <View
            key={index}
            className="h-1 min-w-0 flex-1 overflow-hidden rounded-pill bg-bg-elevated"
          >
            {isFilled ? (
              <View className="h-full w-full rounded-pill bg-brand-stepper" />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
