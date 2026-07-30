import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { ArrowRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { HOME_FAQ_ITEMS } from '@/lib/home/faq-content';
import { useRouter } from 'expo-router';

/** FAQ section (`5723:21017`). */
export function HomeFaq() {
  const router = useRouter();
  return (
    <View className="w-full gap-space-8">
      <Text className="font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary">
        Questions you might have
      </Text>

      <Accordion collapsible variant="card">
        {HOME_FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger>{item.question}</AccordionTrigger>
            <AccordionContent>
              <Text className="font-helvetica text-mobile-body-text leading-[14px] text-text-secondary">
                <Numerals>{item.answer}</Numerals>
              </Text>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <Pressable
        accessibilityRole="button"
        className="flex-row items-center gap-1"
        onPress={() => router.replace('/help-center')}
      >
        <Text
          className={cn(
            'underline',
            'font-helvetica-bold text-mobile-hyperlinks leading-[14px] text-text-link underline',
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
