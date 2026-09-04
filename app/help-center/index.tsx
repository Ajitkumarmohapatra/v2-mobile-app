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
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { HELP_CENTER_FAQ_ITEMS } from '@/lib/faq';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, parseReturnToParam } from '@/lib/routes';
import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { ChevronRight, Mail } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

const SUPPORT_MESSAGE = 'Hi BlinkMoney Team, I need some help!';
const WHATSAPP_URL = `https://wa.me/919004311470?text=${encodeURIComponent(SUPPORT_MESSAGE)}`;
const EMAIL_URL = `mailto:support@blinkmoney.in?subject=${encodeURIComponent(
  'Support Request - BlinkMoney WebApp',
)}&body=${encodeURIComponent(SUPPORT_MESSAGE)}`;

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

  const openLink = useCallback(
    async (url: string, channel: 'email' | 'whatsapp') => {
      setLinkError(null);
      logEvent(
        channel === 'email'
          ? ANALYTICS_EVENT_NAMES.HELP_CENTER_EMAIL_OPENED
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
            subtitle="Available 24/7 to assist you"
            title="WhatsApp Us"
            onPress={() => void openSupportLink(WHATSAPP_URL, 'whatsapp')}
          />
          <SupportCard
            icon={
              <NativeWindLucideIcon
                className="text-brand-decorative"
                icon={Mail}
                size={26}
              />
            }
            subtitle="Get ready under 30 minutes"
            title="Email Us"
            onPress={() => void openSupportLink(EMAIL_URL, 'email')}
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
          {HELP_CENTER_FAQ_ITEMS.map((item, index) => (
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
