import { logEvent, logScreenView } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState, HelpDrawer } from '@/components/app/_shared';
import { BorrowHome } from '@/components/app/borrow/borrow-home';
import { ActivityHome } from '@/components/app/home/activity-home';
import { HOME_BODY } from '@/components/app/home/home-body';
import { HomeHeader } from '@/components/app/home/home-header';
import { HomeTabs } from '@/components/app/home/home-tabs';
import { InvestHome } from '@/components/app/home/invest-home';
import { ReferHome } from '@/components/app/rewards/refer-home';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { PageFrame, PageScroll } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { HOME_HELP } from '@/lib/home/home-help';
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
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { View } from 'react-native';

const FLOW = 'home';

/** The flow each section reports crashes and support requests under. */
const SECTION_FLOW: Record<HomeScreenKey, string> = {
  invest: 'wealth_dashboard',
  borrow: 'borrow',
  activity: 'activity',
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
 * Invest, Borrow, Activity and Refer sits between them is the `tab` query
 * parameter and nothing else. Anything in the app — a redirect, a notification,
 * a deep link — reaches a dashboard by naming that parameter, and the section
 * renders on arrival with no intermediate screen.
 */
export default function HomeShell() {
  const params = useLocalSearchParams();
  const screen = parseHomeScreen(
    params[HOME_SCREEN_PARAM] ?? params[LEGACY_HOME_SCREEN_PARAM],
  );
  const [helpVisible, setHelpVisible] = useState(false);

  // Adding to a set is idempotent, so doing it in render costs nothing and the
  // section a deep link lands on is mounted in the very first pass.
  const mounted = useRef(new Set<HomeScreenKey>());
  mounted.current.add(screen);

  // The tabs never change the pathname, so the layout's pathname-keyed screen
  // view cannot see them. Home logs its own states instead, and the layout
  // skips `/` for exactly this reason.
  useEffect(() => {
    logScreenView(String(homeRoute(screen)));
  }, [screen]);

  // Help belongs to the section that was showing when it was opened.
  useEffect(() => {
    setHelpVisible(false);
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

  const help = HOME_HELP[screen];

  return (
    <ErrorBoundary flow={FLOW} screen={screen}>
      <PageFrame>
        <HomeHeader
          onHelpPress={() => {
            logEvent(help.openedEvent);
            setHelpVisible(true);
          }}
        />

        {mounted.current.has('invest') ? (
          <HomeSection active={screen === 'invest'} screen="invest">
            <InvestHome />
          </HomeSection>
        ) : null}
        {mounted.current.has('borrow') ? (
          <HomeSection active={screen === 'borrow'} screen="borrow">
            <BorrowHome />
          </HomeSection>
        ) : null}
        {mounted.current.has('activity') ? (
          <HomeSection active={screen === 'activity'} screen="activity">
            <ActivityHome />
          </HomeSection>
        ) : null}
        {mounted.current.has('refer') ? (
          <HomeSection active={screen === 'refer'} screen="refer">
            <ReferHome />
          </HomeSection>
        ) : null}
      </PageFrame>

      <HomeTabs screen={screen} onSelect={selectScreen} />
      <HelpDrawer
        items={help.items}
        subtitle={help.subtitle}
        supportContext={help.supportContext}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </ErrorBoundary>
  );
}
