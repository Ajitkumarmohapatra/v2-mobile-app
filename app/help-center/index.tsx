import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { IconButton } from '@/components/app/_shared';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageHeader, PageHeading } from '@/components/ui-v2/page';
import { useFaqItems, useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { FAQ_SET_HELP_CENTER, HELP_CENTER_FAQ_ITEMS } from '@/lib/faq';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, parseReturnToParam } from '@/lib/routes';
import { supportCallUrl, supportWhatsAppUrl } from '@/lib/support';
import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { ChevronRight, Phone } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

const WHATSAPP_URL = supportWhatsAppUrl();
const CALL_URL = supportCallUrl();

function SupportCard({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="w-full flex-row items-center  rounded-xl  border border-border-strong bg-bg-card p-4"
      onPress={onPress}
    >
      <View className="mr-3 size-12 items-center justify-center rounded-full border border-border-strong bg-bg-page">
        {icon}
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          {title}
        </Text>
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          <Numerals>{subtitle}</Numerals>
        </Text>
      </View>
      <NativeWindLucideIcon
        className="text-text-primary"
        icon={ChevronRight}
        size={20}
      />
    </Pressable>
  );
}

export default function HelpCenterScreen() {
  return (
    <ErrorBoundary flow="profile" screen="help_center">
      <HelpCenterFlow />
    </ErrorBoundary>
  );
}

function HelpCenterFlow() {
  const colors = useThemeColors();
  const [linkError, setLinkError] = useState<string | null>(null);

  const { items: faqs } = useFaqItems(
    FAQ_SET_HELP_CENTER,
    HELP_CENTER_FAQ_ITEMS,
  );

  const openLink = useCallback(
    async (url: string, channel: 'call' | 'whatsapp') => {
      setLinkError(null);
      logEvent(
        channel === 'call'
          ? ANALYTICS_EVENT_NAMES.HELP_CENTER_CALL_OPENED
          : ANALYTICS_EVENT_NAMES.HELP_CENTER_WHATSAPP_OPENED,
      );
      try {
        await Linking.openURL(url);
      } catch (cause) {
        logApiError(cause, {
          api: 'device/linking/open',
          flow: 'profile',
          screen: 'help_center',
          action: channel,
        });
        setLinkError("We couldn't open this support option. Please try again.");
      }
    },
    [],
  );
  const openSupportLink = useSubmitGuard(openLink);

  // Named by the caller (see `helpCenterRoute`). Home is the fallback for a
  // cold start or deep link, where there is no caller to return to — it routes
  // itself by session state, so it is safe for a signup user too. Parsed rather
  // than cast: `returnTo` arrives from the route, and `linkTo` opens anything
  // that is not a rooted path in an external browser.
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { onBack } = useScreenBack(
    parseReturnToParam(returnTo) ?? href(AppRoute.Home),
  );

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />

      <PageHeading
        className="text-center"
        highlightedText="Support and FAQ's"
      />

      <View className="gap-2">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          Support Service
        </Text>
        <View className="gap-3">
          <SupportCard
            icon={
              <Ionicons
                color={colors.semantic.success}
                name="logo-whatsapp"
                size={26}
              />
            }
            subtitle="Chat with us"
            title="WhatsApp"
            onPress={() => void openSupportLink(WHATSAPP_URL, 'whatsapp')}
          />
          <SupportCard
            icon={
              <NativeWindLucideIcon
                className="text-brand-decorative"
                icon={Phone}
                size={26}
              />
            }
            subtitle="24×7 support"
            title="Call Now"
            onPress={() => void openSupportLink(CALL_URL, 'call')}
          />
          {linkError ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {linkError}
            </Text>
          ) : null}
        </View>
      </View>
      <View className="gap-2">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          FAQs
        </Text>
        <Accordion collapsible variant="default">
          {faqs.map((item, index) => (
            <AccordionItem key={item.question} value={`faq-${index}`}>
              <AccordionTrigger textClassName="font-mulish-bold text-mobile-secondary-text leading-[150%]">
                {item.question}
              </AccordionTrigger>
              <AccordionContent>
                <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                  <Numerals>{item.answer}</Numerals>
                </Text>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </View>
    </Page>
  );
}
