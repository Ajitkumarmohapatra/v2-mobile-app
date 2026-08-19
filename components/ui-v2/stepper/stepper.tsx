import { cn } from '@/lib/utils';
import { View } from 'react-native';

export interface StepperProps {
  currentStep: number;
  totalSteps: number;
  className?: string;
}

/** Which of the three token colors a segment wears. */
function segmentClass(index: number, currentIndex: number): string {
  if (index <= currentIndex) return 'bg-brand-accent';
  return 'bg-bg-elevated';
}

export function Stepper({ currentStep, totalSteps, className }: StepperProps) {
  const safeTotal = Math.max(1, Math.floor(totalSteps));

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
      className={cn('w-full flex-row gap-1', className)}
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
