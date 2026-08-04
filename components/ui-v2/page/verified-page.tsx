import { router, type Href } from 'expo-router';
import { BadgeCheck } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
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
      contentClassName="items-center justify-center gap-6 px-4"
      scrollable={false}
    >
      <NativeWindLucideIcon
        className="text-brand-secondary"
        icon={BadgeCheck}
        size={96}
        strokeWidth={1.6}
      />

      <View className="items-center gap-2">
        {accent ? (
          <PageHeading
            className="text-center"
            highlightedText={accent}
            leadingText={heading}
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
