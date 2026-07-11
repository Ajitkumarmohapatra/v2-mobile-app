import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Pressable, Text, View, type PressableProps } from 'react-native';

import {
  RadioButton,
  type RadioAccent,
} from '@/components/ui/input/radio-button';
import { FlowChip } from '@/components/ui/tag/flow-chip';
import { Tag, type TagVariant } from '@/components/ui/tag/tag';
import { TagPopular } from '@/components/ui/tag/tag-popular';
import {
  AxisTrustLogo,
  IciciTrustLogo,
  SbiTrustLogo,
} from '@/components/ui/trust/trust-bank-logos';

import { IntentCalculatorButton } from './intent-calculator-button';
import { IntentCardBackground } from './intent-card-background';

export type IntentFlow = 'save' | 'borrow';

const CARD_HEIGHT: Record<IntentFlow, number> = {
  save: 198,
  borrow: 208,
};

/** Figma absolute Y positions from card top. */
const layout = {
  save: {
    headerTop: 16,
    titleTop: 44,
    poweredByTop: 134,
    tagTop: 162,
    tagLeft: [10, 117] as const,
  },
  borrow: {
    headerTop: 26,
    titleTop: 54,
    poweredByTop: 144,
    tagTop: 172,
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
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-neutrals-grey',
        })}
      >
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
  showPopularTag?: boolean;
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
  showPopularTag = false,
  onCalculatorPress,
  className,
  accessibilityRole = 'radio',
  onPress,
  ...pressableProps
}: IntentCardProps) {
  const coords = layout[flow];
  const flowTagVariant = tagVariant[flow];
  const defaultBadges: [string, string] =
    flow === 'save'
      ? ['SEBI compliant', 'Zero Lock-IN']
      : ['RBI Compliant', '9.99%  p.a*'];
  const [badgeStart, badgeEnd] = badges ?? defaultBadges;
  const tagIcon = <Text className="text-brand-icons">✦</Text>;

  const popularOffset = showPopularTag && flow === 'save' ? 4 : 0;

  return (
    <View
      className={cn('relative w-full max-w-[358px]', className)}
      style={{
        height: CARD_HEIGHT[flow] + popularOffset,
        paddingTop: popularOffset,
      }}
    >
      <View
        className="absolute bottom-0 left-0 right-0"
        style={{ top: popularOffset }}
      >
        <IntentCardBackground flow={flow} />
      </View>

      {showPopularTag && flow === 'save' ? (
        <View className="absolute right-[16px] top-0 z-10">
          <TagPopular />
        </View>
      ) : null}

      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityState={{ selected }}
        className={cn(
          'absolute bottom-0 left-0 right-0',
          !selected && 'opacity-50',
        )}
        style={{ top: popularOffset }}
        onPress={onPress}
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
          <Text
            className={textStyleClassName(mobileTextStyles.h2, {
              colorClass: 'text-neutrals-black',
            })}
          >
            {title}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-neutrals-grey',
            })}
          >
            {description}
          </Text>
          {detailLine ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-neutrals-grey',
              })}
            >
              {detailLine}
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
  );
}
