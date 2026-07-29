import { router, type Href } from 'expo-router';
import { BadgeCheck } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

import { Page } from './page';

const headingClass = cn(
  textStyleClassName(mobileTextStyles.h1),
  'font-helvetica-bold text-text-primary',
);
const accentClass = cn(headingClass, 'text-brand-secondary');
const descriptionClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

export interface VerifiedPageProps {
  /** Heading / page name. Renders in the primary color. */
  heading: string;
  /** Optional second line rendered in the accent (green) color. */
  accent?: string;
  /** Sub-copy below the heading. */
  description: string;
  /** Destination to navigate to after {@link routeSeconds}. */
  route: Href;
  /** Delay before routing, in milliseconds. */
  routeSeconds: number;
  /** Optional content rendered below the description, 4rem down. */
  container?: ReactNode;
}

/** Success splash — inlined check badge, heading + description, auto-routes. */
export function VerifiedPage({
  heading,
  accent,
  description,
  route,
  routeSeconds,
  container,
}: VerifiedPageProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace(route);
    }, routeSeconds);
    return () => clearTimeout(timer);
  }, [route, routeSeconds]);

  return (
    <Page
      contentClassName="items-center justify-center gap-6 px-space-16"
      scrollable={false}
    >
      <NativeWindLucideIcon
        className="text-brand-secondary"
        icon={BadgeCheck}
        size={96}
        strokeWidth={1.6}
      />

      <View className="items-center gap-space-8">
        <Text className={cn('text-center', headingClass)}>
          {heading}
          {accent ? '\n' : ''}
          {accent ? <Text className={accentClass}>{accent}</Text> : null}
        </Text>
        <Text className={cn('text-center', descriptionClass)}>
          {description}
        </Text>
      </View>

      {container ? (
        <View className="w-full items-center">{container}</View>
      ) : null}
    </Page>
  );
}
