import { router, type Href } from 'expo-router';
import { BadgeCheck } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { useHaptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

import { Page } from './page';
import { PageHeading } from './page-heading';

const headingClass =
  'font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary';
const descriptionClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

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
  /**
   * Success haptic on entry. Default `true`. This is the single buzz for the
   * whole completion — anything riding the same moment (the Blink-coins
   * animation, for one) shares it rather than firing its own.
   */
  haptic?: boolean;
}

/** Success splash — inlined check badge, heading + description, auto-routes. */
export function VerifiedPage({
  heading,
  accent,
  description,
  route,
  routeSeconds,
  container,
  haptic = true,
}: VerifiedPageProps) {
  const { success } = useHaptics();

  // Fires once for the screen, not once per render of it.
  useEffect(() => {
    if (haptic) success();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        {accent ? (
          <PageHeading
            className="text-center"
            highlightedText={accent}
            leadingText={`${heading}\n`}
          />
        ) : (
          <Text className={cn('text-center', headingClass)}>{heading}</Text>
        )}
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
