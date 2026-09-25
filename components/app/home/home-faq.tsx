import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useFaqItems } from '@/hooks/shared/useFaqItems';
import { FAQ_SET_BY_PAGE, FAQPage, HOME_INVEST_FAQ_ITEMS } from '@/lib/faq';
import { AppRoute, helpCenterRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useRouter } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { InteractionManager, Pressable, Text, View } from 'react-native';

export function HomeFaq() {
  const router = useRouter();

  const [isReadyToFetchFaqs, setIsReadyToFetchFaqs] = useState(false);
  useEffect(() => {
    const interactionTask = InteractionManager.runAfterInteractions(() =>
      setIsReadyToFetchFaqs(true),
    );
    return () => interactionTask.cancel();
  }, []);
  const { topItems: topFaqs } = useFaqItems(
    FAQ_SET_BY_PAGE[FAQPage.HOME_INVEST],
    HOME_INVEST_FAQ_ITEMS,
    isReadyToFetchFaqs,
  );

  return (
    <View className="w-full gap-2 pb-4">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Questions you might have
      </Text>

      <Accordion collapsible variant="default">
        {topFaqs.map((faq) => (
          <AccordionItem
            key={faq.question}
            value={faq.question}
            className="py-3"
          >
            <AccordionTrigger textClassName="font-mulish-bold text-mobile-body-text leading-[150%]">
              {faq.question}
            </AccordionTrigger>
            <AccordionContent>
              <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
                <Numerals>{faq.answer}</Numerals>
              </Text>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <Pressable
        accessibilityRole="button"
        className="flex-row items-center gap-1"
        onPress={() => router.push(helpCenterRoute(href(AppRoute.Home)))}
      >
        <Text
          className={cn(
            'underline',
            'font-mulish-bold text-mobile-hyperlinks leading-[150%] text-text-link underline',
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
