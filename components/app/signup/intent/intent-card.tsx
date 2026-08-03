import { FlowChip } from '@/components/app/signup/intent/flow-chip';
import { RadioButton } from '@/components/app/signup/intent/radio-button';
import { Tag } from '@/components/app/signup/intent/tag';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { AmcLogo, amcLogoSource } from '@/lib/assets';
import { useHaptics } from '@/lib/haptics';
import { logWarn } from '@/lib/observability';
import { cn } from '@/lib/utils';
import { Image } from 'expo-image';
import { Sparkles } from 'lucide-react-native';
import { Pressable, Text, View, type PressableProps } from 'react-native';

export type IntentFlow = 'save' | 'borrow';

const LOGO_SIZE = 20;
const LOGO_STEP = 18;

const DEFAULT_POWERED_BY: AmcLogo[] = [
  AmcLogo.Icici,
  AmcLogo.Sbi,
  AmcLogo.Axis,
];

function PoweredByRow({ logos }: { logos: AmcLogo[] }) {
  if (!logos.length) return null;

  const source = (logo: AmcLogo) => amcLogoSource(logo);

  return (
    <View className="flex-row items-center gap-space-8">
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary">
        Powered by
      </Text>
      <View
        style={{
          height: LOGO_SIZE,
          width: LOGO_STEP * (logos.length - 1) + LOGO_SIZE,
        }}
      >
        {logos.map((logo, index) => (
          <View
            key={logo}
            className="absolute top-0"
            style={{ left: index * LOGO_STEP, zIndex: logos.length - index }}
          >
            <View className="overflow-hidden rounded-full border border-brand-secondary bg-neutrals-white p-0.5">
              <Image
                accessibilityIgnoresInvertColors
                contentFit="contain"
                source={source(logo)}
                style={{ width: 18, height: 18, borderRadius: 100 }}
                onError={({ error }) =>
                  logWarn('AMC logo failed to load', source(logo).uri, error)
                }
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export interface IntentCardProps extends Omit<PressableProps, 'children'> {
  flow: IntentFlow;
  selected?: boolean;
  title: string;
  /** One line of copy per entry, stacked under the title. */
  description: string[];
  badges?: [string, string];
  /** Fund houses in the "Powered by" row, front to back. */
  poweredBy?: AmcLogo[];
  className?: string;
}

/** App component — signup intent picker card. */
export function IntentCard({
  flow,
  selected = false,
  title,
  description,
  badges,
  poweredBy = DEFAULT_POWERED_BY,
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
        <View pointerEvents="none">
          <RadioButton selected={selected} />
        </View>
      </View>

      <View className="gap-space-8">
        <Text className="font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary">
          {title}
        </Text>
        <View className="gap-space-4">
          {description.map((line) => (
            <Text
              key={line}
              className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
            >
              <Numerals>{line}</Numerals>
            </Text>
          ))}
        </View>
      </View>

      <View className="flex-row flex-wrap items-center justify-between gap-space-8">
        <View className="flex-row flex-wrap items-center gap-space-8">
          <Tag icon={tagIcon}>{badgeStart}</Tag>
          <Tag icon={tagIcon}>{badgeEnd}</Tag>
        </View>
        <PoweredByRow logos={poweredBy} />
      </View>
    </Pressable>
  );
}
