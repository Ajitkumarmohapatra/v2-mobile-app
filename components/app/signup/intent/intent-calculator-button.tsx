import { Pressable } from 'react-native';

import CalculatorBorrow from '@/assets/images/intent/calculator-borrow.svg';
import CalculatorSave from '@/assets/images/intent/calculator-save.svg';
import { cn } from '@/lib/utils';

import type { IntentFlow } from '@/components/app/signup/intent/intent-card';

const calculatorIcons: Record<IntentFlow, typeof CalculatorSave> = {
  save: CalculatorSave,
  borrow: CalculatorBorrow,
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
  const Icon = calculatorIcons[flow];

  return (
    <Pressable
      accessibilityLabel="Open calculator"
      accessibilityRole="button"
      className={cn('size-10', className)}
      onPress={onPress}
    >
      <Icon height={40} width={40} />
    </Pressable>
  );
}
