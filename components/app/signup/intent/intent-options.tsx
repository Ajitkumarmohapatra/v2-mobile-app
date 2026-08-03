import { IntentCalculator } from '@/components/app/signup/intent/intent-calculator';
import {
  IntentCard,
  type IntentFlow,
} from '@/components/app/signup/intent/intent-card';
import { AmcLogo } from '@/lib/assets';
import { cn } from '@/lib/utils';
import { View } from 'react-native';

export interface IntentOption {
  flow: IntentFlow;
  title: string;
  description: string[];
  badges: [string, string];
  poweredBy: AmcLogo[];
}

/** Signup-specific intent card copy — Figma `4960:18547`. */
export const SIGNUP_INTENT_OPTIONS: IntentOption[] = [
  {
    flow: 'save',
    title: 'I want to start building wealth',
    description: [
      'Daily savings in Stocks + FD + Gold, from ₹21/day',
      'Compound daily and borrow against it anytime',
    ],
    badges: ['SEBI compliant', 'Zero Lock-IN'],
    poweredBy: [AmcLogo.Icici, AmcLogo.Sbi, AmcLogo.Axis],
  },
  {
    flow: 'borrow',
    title: 'I want loan against my funds',
    description: [
      'Quick cash without selling your mutual funds',
      'Cash in the bank. Portfolio still compounding.',
    ],
    badges: ['RBI Compliant', '9.99%  p.a*'],
    poweredBy: [AmcLogo.Dsp],
  },
];

export interface IntentOptionsProps {
  selected: IntentFlow;
  onSelect: (flow: IntentFlow) => void;
}

/** App component — maps signup intent config onto app `IntentCard`. */
export function IntentOptions({ selected, onSelect }: IntentOptionsProps) {
  return (
    <View accessibilityRole="radiogroup" className="w-full gap-space-24">
      {SIGNUP_INTENT_OPTIONS.map((option) => (
        <View
          key={option.flow}
          className={cn(
            'w-full rounded-3xl border-2',
            selected === option.flow
              ? 'border-border-accent'
              : 'border-transparent',
          )}
        >
          <IntentCard
            badges={option.badges}
            className="z-[2] -mb-5"
            description={option.description}
            flow={option.flow}
            poweredBy={option.poweredBy}
            selected={selected === option.flow}
            title={option.title}
            onPress={() => onSelect(option.flow)}
          />
          <IntentCalculator
            className="z-[1]"
            flow={option.flow}
            selected={selected === option.flow}
          />
        </View>
      ))}
    </View>
  );
}
