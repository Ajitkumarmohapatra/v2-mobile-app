import { RadioGroup, RadioGroupItem } from '@/components/ui-v2/radio-group';
import { Text, View } from 'react-native';

/** Which of the two ways out of an investment the screen is offering. */
export type WithdrawMode = 'withdraw' | 'borrow';

const MODE_OPTIONS: {
  value: WithdrawMode;
  title: string;
  subtitle: string;
  tag: string;
}[] = [
  {
    value: 'withdraw',
    title: 'Withdraw',
    subtitle: 'Sell & take out',
    tag: 'Exits Market',
  },
  {
    value: 'borrow',
    title: 'Borrow',
    subtitle: 'Loan against funds',
    tag: 'Stays invested',
  },
];

export interface WithdrawModeSelectorProps {
  value: WithdrawMode;
  onChange: (mode: WithdrawMode) => void;
}

/** Withdraw vs borrow choice, driving the table below it and the footer CTA. */
export function WithdrawModeSelector({
  value,
  onChange,
}: WithdrawModeSelectorProps) {
  return (
    <RadioGroup
      accessibilityLabel="Choose withdraw or borrow"
      itemClassName="flex-1 rounded-small-card bg-bg-card"
      orientation="horizontal"
      radioPosition="right-top"
      size="sm"
      value={value}
      variant="outline"
      onValueChange={(next) => onChange(next as WithdrawMode)}
    >
      {MODE_OPTIONS.map((option) => (
        <RadioGroupItem
          key={option.value}
          accessibilityLabel={`${option.title} — ${option.subtitle}`}
          contentClassName="min-w-0 flex-1 gap-1 "
          value={option.value}
        >
          <View className="w-full gap-1">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              {option.title}
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              {option.subtitle}
            </Text>
            <View className="self-start rounded-input bg-bg-chip px-2 py-1">
              <Text className="font-mulish-bold text-mobile-chip-text leading-[150%] text-text-primary">
                {option.tag}
              </Text>
            </View>
          </View>
        </RadioGroupItem>
      ))}
    </RadioGroup>
  );
}
