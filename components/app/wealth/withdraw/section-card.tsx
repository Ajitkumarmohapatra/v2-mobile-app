import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type SectionSurface = 'card' | 'plain';
type SectionCornerRadius = 'xl' | 'large-card';

const SURFACE_CLASS: Record<SectionSurface, string> = {
  card: 'bg-bg-card p-4',
  plain: '',
};

const CORNER_RADIUS_CLASS: Record<SectionCornerRadius, string> = {
  xl: 'rounded-xl',
  'large-card': 'rounded-large-card',
};

export function SectionCard({
  title,
  titleAccessory,
  surface = 'card',
  cornerRadius = 'xl',
  className,
  children,
}: {
  title?: string;
  titleAccessory?: ReactNode;
  surface?: SectionSurface;
  cornerRadius?: SectionCornerRadius;
  className?: string;
  children: ReactNode;
}) {
  return (
    <View
      className={cn(
        'w-full gap-3',
        SURFACE_CLASS[surface],
        surface === 'card' && CORNER_RADIUS_CLASS[cornerRadius],
        className,
      )}
    >
      {title ? (
        <View className="flex-row items-center justify-between gap-3">
          <Text className="shrink font-mulish-bold text-mobile-heading-3 text-text-primary">
            {title}
          </Text>
          {titleAccessory}
        </View>
      ) : null}
      {children}
    </View>
  );
}
