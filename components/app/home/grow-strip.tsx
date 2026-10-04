import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export type GrowStripTone = 'info' | 'error' | 'neutral';

const STRIP_TONE_CLASS: Record<GrowStripTone, string> = {
  info: 'bg-semantic-info-bg',
  error: 'bg-semantic-error-bg',
  neutral: 'bg-bg-elevated',
};

const CHEVRON_TONE_CLASS: Record<GrowStripTone, string> = {
  info: 'text-semantic-info',
  error: 'text-semantic-error',
  neutral: 'text-text-secondary',
};

export function GrowStrip({
  title,
  subtitle,
  tone = 'info',
  onPress,
  showIndicator = false,
  className,
}: {
  title: string;
  subtitle?: string | null;
  tone?: GrowStripTone;
  onPress?: () => void;
  showIndicator?: boolean;
  className?: string;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'w-full flex-row items-center gap-3 rounded-xl p-3',
        STRIP_TONE_CLASS[tone],
        className,
      )}
    >
      {showIndicator ? (
        <View className="w-1 self-stretch rounded-pill bg-semantic-info" />
      ) : null}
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
      {onPress ? (
        <NativeWindLucideIcon
          icon={ChevronRight}
          size={18}
          className={CHEVRON_TONE_CLASS[tone]}
        />
      ) : null}
    </Pressable>
  );
}
