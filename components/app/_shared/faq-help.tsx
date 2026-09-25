import { logEvent } from '@/analytics/analytics';
import { DrawerSheet } from '@/components/app/_shared/drawer-sheet';
import { IconButton } from '@/components/app/_shared/icon-button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useFaqItems, type FaqItems } from '@/hooks/shared/useFaqItems';
import {
  FAQ_CONTENT,
  FAQ_SET_BY_PAGE,
  type FAQPage,
  type FaqPageConfig,
} from '@/lib/faq';
import { openSupportCall, openSupportWhatsApp } from '@/lib/support';
import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

function FaqDrawer({
  config,
  faqs,
  visible,
  onClose,
}: {
  config: FaqPageConfig;
  faqs: FaqItems;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useThemeColors();

  const [expanded, setExpanded] = useState(false);

  const visibleFaqs = expanded ? faqs.items : faqs.topItems;
  const hasMoreFaqs = faqs.items.length > faqs.topItems.length;

  function handleClose() {
    setExpanded(false);
    onClose();
  }

  return (
    <DrawerSheet
      subtitle={config.subtitle}
      title={config.title ?? 'Quick answers'}
      visible={visible}
      onClose={handleClose}
      footer={
        <View className="flex-row gap-2 px-4 pb-4 pt-4">
          <Button
            accessibilityLabel="Call support"
            className="min-w-0 flex-1 border border-border-strong"
            align="start"
            variant="secondary"
            size="lg"
            onPress={() => openSupportCall(config.support)}
          >
            <Ionicons color={colors.brand.icons} name="call" size={28} />
            <View className="ml-0.5">
              <Text className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-primary">
                Call Now
              </Text>
              <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                <Numerals>24×7 support</Numerals>
              </Text>
            </View>
          </Button>
          <Button
            accessibilityLabel="WhatsApp support"
            className="min-w-0 flex-1"
            align="start"
            variant="default"
            size="lg"
            onPress={() => openSupportWhatsApp(config.support)}
          >
            <Ionicons
              color={colors.text.onAccent}
              name="logo-whatsapp"
              size={28}
            />
            <View className="ml-0.5">
              <Text className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-on-accent">
                WhatsApp
              </Text>
              <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-on-accent">
                Chat with us
              </Text>
            </View>
          </Button>
        </View>
      }
    >
      <View className="gap-4 py-2">
        {visibleFaqs.length > 0 ? (
          <Accordion collapsible variant="default">
            {visibleFaqs.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question}>
                <AccordionTrigger textClassName="font-mulish-bold text-mobile-secondary-text leading-[150%]">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent>
                  <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                    <Numerals>{faq.answer}</Numerals>
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        ) : null}

        {hasMoreFaqs && !expanded ? (
          <Pressable
            accessibilityRole="button"
            className="flex-row items-center gap-1 self-start"
            hitSlop={8}
            onPress={() => setExpanded(true)}
          >
            <Text className="font-mulish-bold text-mobile-hyperlinks leading-[150%] text-text-link underline">
              <Numerals>{`View all ${faqs.items.length} questions`}</Numerals>
            </Text>
            <NativeWindLucideIcon
              className="text-text-link"
              icon={ChevronDown}
              size={14}
            />
          </Pressable>
        ) : null}
      </View>
    </DrawerSheet>
  );
}

export function FaqHelpButton({ faqPage }: { faqPage: FAQPage }) {
  const [isOpen, setIsOpen] = useState(false);
  const config = FAQ_CONTENT[faqPage];

  const [drawerFaqPage, setDrawerFaqPage] = useState(faqPage);
  if (drawerFaqPage !== faqPage) {
    setDrawerFaqPage(faqPage);
    setIsOpen(false);
  }

  const faqs = useFaqItems(FAQ_SET_BY_PAGE[faqPage], config.items);

  function handleHelpPress() {
    if (config.event) logEvent(config.event, config.eventProps);
    setIsOpen(true);
  }

  return (
    <>
      <IconButton variant="help" onPress={handleHelpPress} />
      <FaqDrawer
        key={faqPage}
        config={config}
        faqs={faqs}
        visible={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
