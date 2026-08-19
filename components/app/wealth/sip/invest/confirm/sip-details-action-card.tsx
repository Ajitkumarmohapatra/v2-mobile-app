import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { ChevronRight, FileText } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface SipDetailsActionCardProps {
  onPress: () => void;
  label?: string;
}

export function SipDetailsActionCard({
  onPress,
  label = 'View SIP details',
}: SipDetailsActionCardProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      className="w-full flex-row  items-center gap-3 rounded-xl bg-bg-card p-4"
      onPress={onPress}
    >
      <View className="items-center justify-center rounded-[10px] bg-bg-icon-bg p-4">
        <NativeWindLucideIcon
          className="text-brand-icons"
          icon={FileText}
          size={16}
        />
      </View>
      <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {label}
      </Text>
      <NativeWindLucideIcon
        className="text-text-secondary"
        icon={ChevronRight}
        size={20}
      />
    </Pressable>
  );
}
