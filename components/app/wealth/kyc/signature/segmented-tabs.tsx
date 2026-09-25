import { Pressable, Text, View } from 'react-native';
import { SIGNATURE_MODES, type SignatureMode } from './constants';

interface SegmentedTabsProps {
  value: SignatureMode;
  disabled?: boolean;
  onChange: (value: SignatureMode) => void;
}

export function SegmentedTabs({
  value: selectedMode,
  onChange,
  disabled = false,
}: SegmentedTabsProps) {
  return (
    <View className="flex-row rounded-xl bg-bg-elevated p-1">
      {SIGNATURE_MODES.map((mode) => {
        const isSelected = mode.value === selectedMode;
        return (
          <Pressable
            key={mode.value}
            disabled={disabled}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected, disabled }}
            className={`flex-1 items-center rounded-lg py-3 ${isSelected ? 'bg-neutrals-white' : ''}`}
            onPress={() => onChange(mode.value)}
          >
            <Text
              className={`text-mobile-body-text leading-[150%] ${
                isSelected
                  ? 'font-mulish-bold text-text-primary'
                  : 'font-mulish-medium text-text-secondary'
              }`}
            >
              {mode.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
