import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export function GrowStrip({
  title,
  subtitle,
  tone = 'info',
  onPress,
}: {
  title: string;
  subtitle?: string | null;
  tone?: 'info' | 'error';
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={
        tone === 'error'
          ? 'w-full flex-row items-center gap-3 rounded-xl bg-semantic-error-bg p-3'
          : 'w-full flex-row items-center gap-3 rounded-xl bg-semantic-info-bg p-3'
      }
    >
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-mulish-bold text-mobile-body-text leading-150 text-text-primary">
          {title}
        </Text>
        {subtitle ? (
          <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <NativeWindLucideIcon
        icon={ChevronRight}
        size={18}
        className={
          tone === 'error' ? 'text-semantic-error' : 'text-semantic-info'
        }
      />
    </Pressable>
  );
}
