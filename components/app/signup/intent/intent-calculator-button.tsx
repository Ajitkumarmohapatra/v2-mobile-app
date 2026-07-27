import { LinearGradient } from 'expo-linear-gradient';
import { Calculator } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

import type { IntentFlow } from '@/components/app/signup/intent/intent-card';

/**
 * The gradient is translucent, so whatever sits behind it decides the plate
 * colour — that has to be the themed card surface, not a fixed white.
 * Border colours are the flow's own brand tokens.
 */
const calculatorStyles: Record<
  IntentFlow,
  {
    borderColorKey: 'saveTeal' | 'borrowSlate';
    colors: readonly [string, string];
    iconClassName: string;
  }
> = {
  save: {
    borderColorKey: 'saveTeal',
    colors: ['rgba(21, 178, 149, 0.2)', 'rgba(0, 255, 208, 0.2)'],
    iconClassName: 'text-flow-save-teal',
  },
  borrow: {
    borderColorKey: 'borrowSlate',
    colors: ['rgba(108, 77, 255, 0.2)', 'rgba(40, 28, 94, 0.2)'],
    iconClassName: 'text-flow-borrow-slate',
  },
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
  const style = calculatorStyles[flow];
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityLabel="Open calculator"
      accessibilityRole="button"
      className={cn('size-10', className)}
      onPress={onPress}
    >
      <LinearGradient
        colors={style.colors}
        end={{ x: 0.5, y: 1 }}
        start={{ x: 0.5, y: 0 }}
        style={{
          alignItems: 'center',
          backgroundColor: colors.bg.card,
          borderColor: colors.flow[style.borderColorKey],
          borderRadius: 12,
          borderWidth: 1,
          height: 40,
          justifyContent: 'center',
          width: 40,
        }}
      >
        <NativeWindLucideIcon
          className={style.iconClassName}
          icon={Calculator}
          size={24}
        />
      </LinearGradient>
    </Pressable>
  );
}
