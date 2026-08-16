import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { UserAvatar } from '@/components/ui-v2/avatar';
import { PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import { useUserStore } from '@/store/user';
import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';

const nameClass =
  'font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary';

export function HomeAvatarButton() {
  const firstName = useUserStore((s) => s.user?.firstName)?.trim();

  return (
    <Pressable
      accessibilityLabel="Open profile"
      accessibilityRole="button"
      className="w-fit flex-row items-center gap-2"
      onPress={() => {
        logEvent(ANALYTICS_EVENT_NAMES.PROFILE_OPENED);
        router.push(href(AppRoute.Profile));
      }}
    >
      <UserAvatar size={36} />
      {firstName ? <Text className={nameClass}>{firstName}</Text> : null}
    </Pressable>
  );
}

/**
 * The one home header, owned by the shell and identical in all four states.
 *
 * The only thing a section changes is which FAQ context the Help button answers
 * for; the header itself is the same one every time. Give it more than that
 * only when a section genuinely needs a different header — never to
 * reintroduce a per-section copy.
 */
export function HomeHeader({ faqPage }: { faqPage: FAQPage }) {
  return <PageHeader faqPage={faqPage} leftContent={<HomeAvatarButton />} />;
}
