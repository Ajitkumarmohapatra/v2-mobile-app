import { cn } from '@/lib/utils';
import { useId } from 'react';
import { Pressable } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { INTENT_CALCULATOR_KEYPAD_PATH } from '@/components/app/signup/intent/intent-calculator-path';
import type { IntentFlow } from '@/components/app/signup/intent/intent-card';

const strokeColors: Record<IntentFlow, string> = {
  save: '#26AE95',
  borrow: '#6C4DFF',
};

const gradientStops: Record<IntentFlow, [string, string]> = {
  save: ['#15B295', '#00FFD0'],
  borrow: ['#6C4DFF', '#281C5E'],
};

/** App component — calculator notch on intent card. */
export function IntentCalculatorButton({
  flow,
  onPress,
  className,
}: {
  flow: IntentFlow;
  onPress?: () => void;
  className?: string;
}) {
  const gradId = useId().replace(/:/g, '');
  const stroke = strokeColors[flow];
  const [gradStart, gradEnd] = gradientStops[flow];

  return (
    <Pressable
      accessibilityLabel="Open calculator"
      accessibilityRole="button"
      className={cn('size-10', className)}
      onPress={onPress}
    >
      <Svg height={40} viewBox="0 0 40 40" width={40}>
        <Rect fill="#FFFFFF" height={39} rx={11.5} width={39} x={0.5} y={0.5} />
        <Rect
          fill={`url(#${gradId})`}
          fillOpacity={0.2}
          height={39}
          rx={11.5}
          width={39}
          x={0.5}
          y={0.5}
        />
        <Rect
          fill="none"
          height={39}
          rx={11.5}
          stroke={stroke}
          width={39}
          x={0.5}
          y={0.5}
        />
        <Path d={INTENT_CALCULATOR_KEYPAD_PATH} fill={stroke} />
        <Defs>
          <LinearGradient
            gradientUnits="userSpaceOnUse"
            id={gradId}
            x1={20}
            x2={20}
            y1={0}
            y2={40}
          >
            <Stop stopColor={gradStart} />
            <Stop offset={1} stopColor={gradEnd} />
          </LinearGradient>
        </Defs>
      </Svg>
    </Pressable>
  );
}
