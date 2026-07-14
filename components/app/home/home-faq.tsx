import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

import { HOME_FAQ_ITEMS } from '@/app/home/_shared/home-data';

/** FAQ section (`5723:21017`). */
export function HomeFaq() {
  return (
    <View className="w-full gap-space-8">
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        })}
      >
        Questions you might have
      </Text>

      <Accordion collapsible variant="card">
        {HOME_FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger>{item.question}</AccordionTrigger>
            <AccordionContent>
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {item.answer}
              </Text>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <Pressable accessibilityRole="button" onPress={() => {}}>
        <Text
          className={cn(
            'underline',
            textStyleClassName(mobileTextStyles.hyperlink, {
              colorClass: 'text-text-link',
            }),
          )}
        >
          More questions →
        </Text>
      </Pressable>
    </View>
  );
}
