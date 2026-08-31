import { cn } from '@/lib/utils';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export interface StepperProps {
  currentStep: number;
  totalSteps: number;
  className?: string;
  activeClassName?: string;
  trackClassName?: string;
}

const FILL_DURATION_MS = 260;

function StepperSegment({
  active,
  activeClassName,
  trackClassName,
}: {
  active: boolean;
  activeClassName: string;
  trackClassName: string;
}) {
  const fill = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    fill.value = withTiming(active ? 1 : 0, { duration: FILL_DURATION_MS });
  }, [active, fill]);

  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.value }));

  return (
    <View
      className={cn(
        'h-1 min-w-0 flex-1 overflow-hidden rounded-pill',
        trackClassName,
      )}
    >
      <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
        <View className={cn('h-full w-full rounded-pill', activeClassName)} />
      </Animated.View>
    </View>
  );
}

export function Stepper({
  currentStep,
  totalSteps,
  className,
  activeClassName = 'bg-brand-accent',
  trackClassName = 'bg-bg-elevated',
}: StepperProps) {
  const safeTotal = Math.max(1, Math.floor(totalSteps));

  const cleared = Math.min(Math.max(Math.floor(currentStep), 0), safeTotal);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: safeTotal, now: cleared }}
      className={cn('w-full flex-row gap-1', className)}
    >
      {Array.from({ length: safeTotal }, (_, index) => (
        <StepperSegment
          key={index}
          active={index < cleared}
          activeClassName={activeClassName}
          trackClassName={trackClassName}
        />
      ))}
    </View>
  );
}
