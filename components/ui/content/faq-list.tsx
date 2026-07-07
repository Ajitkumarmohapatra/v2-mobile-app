import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { FaqRow } from '@/components/ui/content/faq-row';

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqListProps {
  title?: string;
  items: FaqItem[];
  /** Allow multiple rows open at once. Default: one at a time. */
  allowMultiple?: boolean;
  onMorePress?: () => void;
  moreLabel?: string;
  className?: string;
}

/** BM Design FAQ block — accordion list + “More questions →”. */
export function FaqList({
  title = 'Questions before you start',
  items,
  allowMultiple = false,
  onMorePress,
  moreLabel = 'More questions →',
  className,
}: FaqListProps) {
  const [openIndexes, setOpenIndexes] = useState<Set<number>>(new Set());

  const toggleIndex = (index: number, open: boolean) => {
    setOpenIndexes((current) => {
      const next = new Set(allowMultiple ? current : []);
      if (open) {
        next.add(index);
      } else {
        next.delete(index);
      }
      return next;
    });
  };

  return (
    <View className={cn('w-full gap-space-8', className)}>
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-heading',
        })}
      >
        {title}
      </Text>

      <View className="gap-1">
        {items.map((item, index) => (
          <FaqRow
            key={item.question}
            answer={item.answer}
            expanded={openIndexes.has(index)}
            question={item.question}
            onExpandedChange={(open) => toggleIndex(index, open)}
          />
        ))}
      </View>

      {onMorePress ? (
        <Pressable accessibilityRole="link" onPress={onMorePress}>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-link',
            })}
          >
            {moreLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
