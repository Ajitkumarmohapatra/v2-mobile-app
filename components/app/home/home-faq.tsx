import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { openSupportEmail } from '@/lib/support';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ArrowRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { HOME_FAQ_ITEMS } from '@/lib/home/faq-content';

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

      <Pressable
        accessibilityRole="button"
        className="flex-row items-center gap-1"
        onPress={() =>
          openSupportEmail({ flow: 'wealth_dashboard', screen: 'faq' })
        }
      >
        <Text
          className={cn(
            'underline',
            textStyleClassName(mobileTextStyles.hyperlink, {
              colorClass: 'text-text-link',
            }),
          )}
        >
          More questions
        </Text>
        <NativeWindLucideIcon
          className="text-text-link"
          icon={ArrowRight}
          size={14}
        />
      </Pressable>
    </View>
  );
}
