import { AppButton } from '@/components/ui/button/button';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export interface WelcomeVideoProps {
  title?: string;
  description?: string;
  ctaLabel?: string;
  onCtaPress?: () => void;
  className?: string;
}

/** BM Design welcome video screen — hero video placeholder + CTA. */
export function WelcomeVideo({
  title = 'Welcome to BlinkMoney',
  description = 'Save daily, grow steadily, and unlock borrowing when you need it.',
  ctaLabel = 'Get started',
  onCtaPress,
  className,
}: WelcomeVideoProps) {
  return (
    <View
      className={cn(
        'flex-1 justify-end bg-bg-page px-space-16 pb-space-24',
        className,
      )}
    >
      <View className="mb-space-24 aspect-video w-full items-center justify-center rounded-large-card bg-bg-elevated">
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-tertiary',
          })}
        >
          Video placeholder
        </Text>
      </View>

      <View className="gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h2, {
            colorClass: 'text-text-heading',
          })}
        >
          {title}
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          {description}
        </Text>
      </View>

      <AppButton className="mt-space-24" showTrailingArrow onPress={onCtaPress}>
        {ctaLabel}
      </AppButton>
    </View>
  );
}
