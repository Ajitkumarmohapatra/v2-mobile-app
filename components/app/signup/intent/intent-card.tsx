import { useHaptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { Sparkles } from 'lucide-react-native';
import { Pressable, Text, View, type PressableProps } from 'react-native';

import {
  AxisTrustLogo,
  IciciTrustLogo,
  SbiTrustLogo,
} from '@/components/app/_shared';
import { FlowChip } from '@/components/app/signup/intent/flow-chip';
import { RadioButton } from '@/components/app/signup/intent/radio-button';
import { Tag } from '@/components/app/signup/intent/tag';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';

export type IntentFlow = 'save' | 'borrow';

function PoweredByRow() {
  return (
    <View className="flex-row items-center gap-space-8">
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary">
        Powered by
      </Text>
      <View className="h-5 w-[52px]">
        <View className="absolute left-0 top-0 z-[3]">
          <IciciTrustLogo />
        </View>
        <View className="absolute left-[16px] top-0 z-[2]">
          <SbiTrustLogo />
        </View>
        <View className="absolute left-[32px] top-0 z-[1]">
          <AxisTrustLogo />
        </View>
      </View>
    </View>
  );
}

export interface IntentCardProps extends Omit<PressableProps, 'children'> {
  flow: IntentFlow;
  selected?: boolean;
  title: string;
  description: string;
  detailLine?: string;
  badges?: [string, string];
  className?: string;
}

/** App component — signup intent picker card. */
export function IntentCard({
  flow,
  selected = false,
  title,
  description,
  detailLine,
  badges,
  className,
  accessibilityRole = 'radio',
  onPress,
  ...pressableProps
}: IntentCardProps) {
  const { selection } = useHaptics();
  // Re-tapping the card already showing is not a selection, so it stays silent.
  const handlePress: PressableProps['onPress'] = (event) => {
    if (!selected) selection();
    onPress?.(event);
  };

  const defaultBadges: [string, string] =
    flow === 'save'
      ? ['SEBI compliant', 'Zero Lock-IN']
      : ['RBI Compliant', '9.99%  p.a*'];
  const [badgeStart, badgeEnd] = badges ?? defaultBadges;
  const tagIcon = (
    <NativeWindLucideIcon
      className="text-brand-icons"
      icon={Sparkles}
      size={12}
    />
  );

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'w-full gap-space-16 rounded-large-card border-2 bg-bg-card p-space-16',
        selected ? 'border-border-accent' : 'border-transparent',
        className,
      )}
      onPress={handlePress}
      {...pressableProps}
    >
      <View className="flex-row items-center justify-between gap-space-8">
        <FlowChip active variant={flow} />
        {/* The card owns the press — the radio is a visual state only. */}
        <View pointerEvents="none">
          <RadioButton selected={selected} />
        </View>
      </View>

      <View className="gap-space-8">
        <Text className="font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary">
          {title}
        </Text>
        <View className="gap-space-4">
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>{description}</Numerals>
          </Text>
          {detailLine ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              <Numerals>{detailLine}</Numerals>
            </Text>
          ) : null}
        </View>
      </View>

      <View className="flex-row flex-wrap items-center justify-between gap-space-8">
        <View className="flex-row flex-wrap items-center gap-space-8">
          <Tag icon={tagIcon}>{badgeStart}</Tag>
          <Tag icon={tagIcon}>{badgeEnd}</Tag>
        </View>
        <PoweredByRow />
      </View>
    </Pressable>
  );
}
