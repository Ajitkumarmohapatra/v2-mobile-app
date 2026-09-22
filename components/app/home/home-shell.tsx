import { logEvent, logScreenView } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { BorrowHome } from '@/components/app/borrow/borrow-home';
import { HistoryHome } from '@/components/app/home/history-home';
import { HOME_BODY } from '@/components/app/home/home-body';
import { HomeHeader } from '@/components/app/home/home-header';
import { HomeTabs } from '@/components/app/home/home-tabs';
import { InvestHome } from '@/components/app/home/invest-home';
import { ReferHome } from '@/components/app/rewards/refer-home';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { PageFrame, PageScroll } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { FAQPage } from '@/lib/faq';
import { switchHomeScreen } from '@/lib/home/home-navigation';
import {
  DEFAULT_HOME_SCREEN,
  HOME_SCREEN_PARAM,
  LEGACY_HOME_SCREEN_PARAM,
  parseHomeScreen,
  type HomeScreenKey,
} from '@/lib/home/home-screen';
import { homeRoute } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';

const FLOW = 'home';

/** The answers each section's Help button opens. */
const HOME_FAQ_PAGE: Record<HomeScreenKey, FAQPage> = {
  invest: FAQPage.HOME_INVEST,
  borrow: FAQPage.HOME_BORROW,
  history: FAQPage.HOME_HISTORY,
  refer: FAQPage.HOME_REFER,
};

/** The flow each section reports crashes under. */
const SECTION_FLOW: Record<HomeScreenKey, string> = {
  invest: 'wealth_dashboard',
  borrow: 'borrow',
  history: 'history',
  refer: 'rewards',
};

/**
 * One home section, kept out of the tree until it is first opened.
 *
 * Mounted lazily and then left mounted: the Invest dashboard's readiness reads
 * (`kyc-evaluation`, `additional-details`, mandate statuses) all set
 * `refetchOnMount: 'always'`, so unmounting on every tab press would refire
 * them each time the user came back. Staying mounted also keeps each
 * dashboard's scroll position and local state across a switch.
 */
function HomeSection({
  active,
  screen,
  children,
}: {
  active: boolean;
  screen: HomeScreenKey;
  children: ReactNode;
}) {
  // `hidden`, not unmounted: an inactive section keeps its scroll position and
  // its query subscriptions while taking no layout at all.
  return (
    <View className={cn('flex-1', !active && 'hidden')}>
      <ErrorBoundary
        flow={SECTION_FLOW[screen]}
        screen={screen}
        fallback={(reset) => (
          <PageScroll {...HOME_BODY}>
            <View className="w-full flex-1 justify-center">
              <FeedbackState
                actionLabel="Try again"
                description="We hit an unexpected problem in this section. The rest of Home still works."
                title="Something went wrong"
                onAction={reset}
              />
            </View>
          </PageScroll>
        )}
      >
        {children}
      </ErrorBoundary>
    </View>
  );
}

/**
 * The single root home screen.
 *
 * `/` owns the header, the bottom tabs and the safe-area frame; which of
 * Invest, Borrow, History and Refer sits between them is the `tab` query
 * parameter and nothing else. Anything in the app — a redirect, a notification,
 * a deep link — reaches a dashboard by naming that parameter, and the section
 * renders on arrival with no intermediate screen.
 */
export default function HomeShell() {
  const params = useLocalSearchParams();
  const screen = parseHomeScreen(
    params[HOME_SCREEN_PARAM] ?? params[LEGACY_HOME_SCREEN_PARAM],
  );

  // Sections stay mounted once visited, so switching back is instant. Held in
  // state and grown during render, so the section a deep link lands on is
  // mounted in the very first pass.
  const [mounted, setMounted] = useState<ReadonlySet<HomeScreenKey>>(
    () => new Set([screen]),
  );
  if (!mounted.has(screen)) setMounted(new Set([...mounted, screen]));

  // The tabs never change the pathname, so the layout's pathname-keyed screen
  // view cannot see them. Home logs its own states instead, and the layout
  // skips `/` for exactly this reason.
  useEffect(() => {
    logScreenView(String(homeRoute(screen)));
  }, [screen]);

  const selectScreen = useCallback((next: HomeScreenKey) => {
    logEvent(ANALYTICS_EVENT_NAMES.HOME_TAB_SELECTED, { screen: next });
    // Kept alongside the generic tab event: the referral funnel is built on it.
    if (next === 'refer') logEvent(ANALYTICS_EVENT_NAMES.REWARDS_OPENED);
    switchHomeScreen(next);
  }, []);

  // Back returns to the default tab first and only then leaves Home, so a user
  // deep-linked into Borrow is never one press from closing the app. On the
  // default tab it is not intercepted at all — `/` is the app's entry screen,
  // where closing *is* what Back means.
  useScreenBackHandler(
    screen === DEFAULT_HOME_SCREEN
      ? undefined
      : () => switchHomeScreen(DEFAULT_HOME_SCREEN),
  );

  return (
    <ErrorBoundary flow={FLOW} screen={screen}>
      <PageFrame className="pb-6">
        <HomeHeader faqPage={HOME_FAQ_PAGE[screen]} />

        {mounted.has('invest') ? (
          <HomeSection active={screen === 'invest'} screen="invest">
            <InvestHome />
          </HomeSection>
        ) : null}
        {mounted.has('borrow') ? (
          <HomeSection active={screen === 'borrow'} screen="borrow">
            <BorrowHome />
          </HomeSection>
        ) : null}
        {mounted.has('history') ? (
          <HomeSection active={screen === 'history'} screen="history">
            <HistoryHome />
          </HomeSection>
        ) : null}
        {mounted.has('refer') ? (
          <HomeSection active={screen === 'refer'} screen="refer">
            <ReferHome />
          </HomeSection>
        ) : null}
      </PageFrame>

      <HomeTabs screen={screen} onSelect={selectScreen} />
    </ErrorBoundary>
  );
}
