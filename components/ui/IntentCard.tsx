import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName, useThemeColors } from '@/lib/theme-tokens';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View, type PressableProps } from 'react-native';

import { RadioButton, type RadioAccent } from './RadioButton';
import { AxisTrustLogo, IciciTrustLogo, SbiTrustLogo } from './TrustBankLogos';

export type IntentFlow = 'save' | 'borrow';

const flowChipLabels: Record<IntentFlow, string> = {
  save: 'Grow',
  borrow: 'Borrow',
};

const flowAccent: Record<IntentFlow, RadioAccent> = {
  save: 'save',
  borrow: 'borrow',
};

function FlowChip({
  flow,
  active,
}: {
  flow: IntentFlow;
  active: boolean;
}) {
  const colors = useThemeColors();
  const iconName = flow === 'save' ? 'trending-up' : 'flash';

  return (
    <View
      className={cn(
        'flex-row items-center gap-1 rounded-2xl px-space-8 py-0.5',
        active && flow === 'save' && 'bg-flow-save-teal',
        active && flow === 'borrow' && 'bg-flow-borrow-slate',
        !active && 'bg-bg-elevated',
      )}
    >
      <Ionicons
        color={active ? colors.neutrals.black : colors.neutrals.grey}
        name={iconName}
        size={12}
      />
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: active ? 'text-neutrals-black' : 'text-neutrals-grey',
        })}
      >
        {flowChipLabels[flow]}
      </Text>
    </View>
  );
}

function PoweredByLogos({ muted }: { muted?: boolean }) {
  return (
    <View className={cn('flex-row items-center', muted && 'opacity-60')}>
      <View className="-mr-[4.5px] z-[3]">
        <IciciTrustLogo />
      </View>
      <View className="-mr-[4.5px] z-[2]">
        <SbiTrustLogo />
      </View>
      <View className="z-[1]">
        <AxisTrustLogo />
      </View>
    </View>
  );
}

export interface IntentCardProps extends Omit<PressableProps, 'children'> {
  flow: IntentFlow;
  selected?: boolean;
  title: string;
  description: string;
  className?: string;
}

/** BM Design intent picker card — Grow / Borrow with radio, copy, powered-by logos. */
export function IntentCard({
  flow,
  selected = false,
  title,
  description,
  className,
  accessibilityRole = 'radio',
  onPress,
  ...pressableProps
}: IntentCardProps) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'min-w-0 flex-1 gap-space-16 rounded-small-card px-space-12 py-space-16',
        selected && flow === 'save' && 'border border-flow-save-teal bg-flow-save-tint',
        selected && flow === 'borrow' && 'border border-flow-borrow-slate bg-flow-borrow-tint',
        !selected && 'bg-bg-card',
        className,
      )}
      onPress={onPress}
      {...pressableProps}
    >
      <View className="flex-row items-start justify-between">
        <FlowChip active={selected} flow={flow} />
        <View pointerEvents="none">
          <RadioButton accent={flowAccent[flow]} selected={selected} />
        </View>
      </View>

      <View className="gap-1">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: selected ? 'text-text-primary' : 'text-text-secondary',
          })}
        >
          {title}
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: selected ? 'text-text-secondary' : 'text-text-tertiary',
          })}
        >
          {description}
        </Text>
      </View>

      <View className="h-px bg-border-subtle" />

      <View className="flex-row items-center justify-between">
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: selected ? 'text-text-secondary' : 'text-text-tertiary',
          })}
        >
          Powered by
        </Text>
        <PoweredByLogos muted={!selected} />
      </View>
    </Pressable>
  );
}
