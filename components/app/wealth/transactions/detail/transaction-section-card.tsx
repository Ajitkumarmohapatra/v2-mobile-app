import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export interface TransactionSectionCardProps {
  /** Stable key for the accordion item. */
  value: string;
  title: string;
  icon: LucideIcon;
  /** Default `true` — both sections read as open in the design. */
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * A collapsible card on the transaction detail screen — `Order status` and
 * `Details` are both this shell.
 *
 * Built on the ui-v2 `Accordion` rather than a local open/closed flag so the
 * chevron rotation, the expand animation and the accessibility state all match
 * every other expandable surface in the app.
 */
export function TransactionSectionCard({
  value,
  title,
  icon,
  defaultOpen = true,
  children,
}: TransactionSectionCardProps) {
  return (
    <Accordion
      className="gap-0"
      defaultValue={defaultOpen ? [value] : []}
      itemClassName="rounded-small-card bg-bg-card"
      size="custom"
      variant="custom"
    >
      <AccordionItem value={value}>
        <AccordionTrigger className="px-4 py-3">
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
          {children}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
