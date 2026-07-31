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
import {
  RadioButton,
  type RadioAccent,
} from '@/components/app/signup/intent/radio-button';
import { Tag, type TagVariant } from '@/components/app/signup/intent/tag';

import { IntentCalculatorButton } from '@/components/app/signup/intent/intent-calculator-button';
import { IntentCardBackground } from '@/components/app/signup/intent/intent-card-background';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';

export type IntentFlow = 'save' | 'borrow';

const CARD_HEIGHT: Record<IntentFlow, number> = {
  save: 263,
  borrow: 273,
};

/** Figma absolute Y positions from card top. */
const layout = {
  save: {
    headerTop: 16,
    titleTop: 44,
    poweredByTop: 172,
    tagTop: 202,
    tagLeft: [10, 117] as const,
  },
  borrow: {
    headerTop: 26,
    titleTop: 54,
    poweredByTop: 182,
    tagTop: 212,
    tagLeft: [10, 117] as const,
  },
} as const;

const flowAccent: Record<IntentFlow, RadioAccent> = {
  save: 'save',
  borrow: 'borrow',
};

const tagVariant: Record<IntentFlow, TagVariant> = {
  save: 'flow-save',
  borrow: 'flow-borrow',
};

function PoweredByRow() {
  return (
    <>
      <View className="relative h-5 w-[52px]">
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
      <Text className="font-helvetica text-mobile-tertiary-text leading-[10px] text-neutrals-grey">
        Powered by
      </Text>
    </>
  );
}

export interface IntentCardProps extends Omit<PressableProps, 'children'> {
  flow: IntentFlow;
  selected?: boolean;
  title: string;
  description: string;
  detailLine?: string;
  badges?: [string, string];
  onCalculatorPress?: () => void;
  className?: string;
}

/** App component — signup intent picker (`4961:164812` / `4961:235972`). */
export function IntentCard({
  flow,
  selected = false,
  title,
  description,
  detailLine,
  badges,
  onCalculatorPress,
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

  const coords = layout[flow];
  const flowTagVariant = tagVariant[flow];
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
    <View
      className={cn('relative w-full max-w-[358px]', className)}
      style={{ height: CARD_HEIGHT[flow] }}
    >
      <View className="absolute inset-0">
        <IntentCardBackground flow={flow} />
      </View>

      <View className={cn('absolute inset-0', !selected && 'opacity-50')}>
        <Pressable
          accessibilityRole={accessibilityRole}
          accessibilityState={{ selected }}
          className="absolute inset-0"
          onPress={handlePress}
          {...pressableProps}
        >
          <View
            className="absolute left-[10px] right-[14px] flex-row items-start justify-between"
            style={{ top: coords.headerTop }}
          >
            <FlowChip active variant={flow} />
            <View>
              <RadioButton accent={flowAccent[flow]} selected={selected} />
            </View>
          </View>

          <View
            className="absolute left-[10px] right-[14px] flex-col gap-1"
            style={{ top: coords.titleTop }}
          >
            <Text className="font-helvetica-medium text-mobile-heading-2 leading-[100%] text-neutrals-black">
              {title}
            </Text>
            <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-neutrals-grey">
              <Numerals>{description}</Numerals>
            </Text>
            {detailLine ? (
              <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-neutrals-grey">
                <Numerals>{detailLine}</Numerals>
              </Text>
            ) : null}
          </View>

          <View
            className="absolute left-[10px] right-[236px] flex-row items-center justify-between"
            style={{ top: coords.poweredByTop }}
          >
            <PoweredByRow />
          </View>

          <Tag
            className="absolute"
            icon={tagIcon}
            onLightSurface
            style={{ top: coords.tagTop, left: coords.tagLeft[0] }}
            variant={flowTagVariant}
          >
            {badgeStart}
          </Tag>
          <Tag
            className="absolute"
            icon={tagIcon}
            onLightSurface
            style={{ top: coords.tagTop, left: coords.tagLeft[1] }}
            variant={flowTagVariant}
          >
            {badgeEnd}
          </Tag>
        </Pressable>

        <IntentCalculatorButton
          className="absolute bottom-0 right-0"
          flow={flow}
          onPress={onCalculatorPress}
        />
      </View>
    </View>
  );
}
