import {
  IntentCard,
  type IntentFlow,
} from './intent-card';
import { View } from 'react-native';

export interface IntentOption {
  flow: IntentFlow;
  title: string;
  description: string;
  detailLine: string;
  badges: [string, string];
  showPopularTag?: boolean;
}

/** Signup-specific intent card copy — Figma `4960:18547`. */
export const SIGNUP_INTENT_OPTIONS: IntentOption[] = [
  {
    flow: 'save',
    title: 'I want to start building wealth',
    description: 'Daily savings in Stocks + FD + Gold, from ₹21/day',
    detailLine: 'Daily ************** ay',
    badges: ['SEBI compliant', 'Zero Lock-IN'],
    showPopularTag: true,
  },
  {
    flow: 'borrow',
    title: 'I want Loan against my funds',
    description: 'Quick cash without selling your mutual funds',
    detailLine: 'Daily ************** ay',
    badges: ['RBI Compliant', '9.99%  p.a*'],
  },
];

export interface IntentOptionsProps {
  selected: IntentFlow;
  onSelect: (flow: IntentFlow) => void;
}

/** App component — maps signup intent config onto app `IntentCard`. */
export function IntentOptions({ selected, onSelect }: IntentOptionsProps) {
  return (
    <View className="w-full gap-space-16">
      {SIGNUP_INTENT_OPTIONS.map((option) => (
        <IntentCard
          key={option.flow}
          badges={option.badges}
          description={option.description}
          detailLine={option.detailLine}
          flow={option.flow}
          selected={selected === option.flow}
          showPopularTag={option.showPopularTag}
          title={option.title}
          onPress={() => onSelect(option.flow)}
        />
      ))}
    </View>
  );
}
