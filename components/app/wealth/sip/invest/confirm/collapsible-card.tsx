import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

/** One section per card, so each card owns its own open/closed state. */
const ITEM_VALUE = 'section';

export interface CollapsibleCardProps {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  /** Open on first render. Default true — the content is the point of the card. */
  defaultOpen?: boolean;
  /** Extra chrome for the card body, e.g. an accent border. */
  className?: string;
}

/**
 * A result-screen card whose body can be folded away, wearing the same header
 * as the static cards beside it (icon tile, heading, hairline divider).
 *
 * The chrome lives here rather than in each card so a collapsible section and a
 * fixed one cannot drift apart visually — on this screen they sit stacked, and
 * a header that shifts by a pixel between them is immediately obvious.
 */
export function CollapsibleCard({
  icon,
  title,
  children,
  defaultOpen = true,
  className,
}: CollapsibleCardProps) {
  return (
    <Accordion
      animationDuration="fast"
      className="w-full gap-0"
      defaultValue={defaultOpen ? [ITEM_VALUE] : []}
      size="custom"
      variant="custom"
    >
      <AccordionItem
        className={cn('rounded-small-card bg-bg-card', className)}
        value={ITEM_VALUE}
      >
        <AccordionTrigger accessibilityLabel={title} className="px-4 py-3">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <View className="size-9 items-center justify-center rounded-[10px] bg-bg-icon-bg">
              <NativeWindLucideIcon
                className="text-brand-icons"
                icon={icon}
                size={16}
              />
            </View>
            <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              {title}
            </Text>
          </View>
        </AccordionTrigger>

        <AccordionContent innerClassName="px-4 pb-4">
          <View className="mb-4 h-px w-full bg-border-subtle" />
          <View className="w-full gap-4">{children}</View>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
