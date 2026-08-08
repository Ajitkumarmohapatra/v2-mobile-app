import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { HOME_FAQ_ITEMS } from '@/lib/home/faq-content';
import type { HomeScreenKey } from '@/lib/home/home-screen';
import { REWARDS_FAQ_ITEMS } from '@/lib/rewards';

type AnalyticsEventName =
  (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];

export interface HomeHelpItem {
  question: string;
  answer: string;
}

export interface HomeHelpConfig {
  subtitle: string;
  items: HomeHelpItem[];
  supportContext: { flow: string; screen: string };
  openedEvent: AnalyticsEventName;
}

const asHelpItems = (
  source: readonly { question: string; answer: string }[],
): HomeHelpItem[] =>
  source.map((item) => ({ question: item.question, answer: item.answer }));

export const HOME_HELP: Record<HomeScreenKey, HomeHelpConfig> = {
  invest: {
    subtitle: 'Everything about your money, in plain words',
    items: asHelpItems(HOME_FAQ_ITEMS),
    supportContext: { flow: 'wealth_dashboard', screen: 'home' },
    openedEvent: ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_HELP_OPENED,
  },
  borrow: {
    subtitle: 'Everything about borrowing against your funds, in plain words',
    items: asHelpItems(HOME_FAQ_ITEMS),
    supportContext: { flow: 'borrow', screen: 'home' },
    openedEvent: ANALYTICS_EVENT_NAMES.BORROW_HELP_OPENED,
  },
  activity: {
    subtitle: 'Everything about your transactions through blinkmoney',
    items: asHelpItems(HOME_FAQ_ITEMS),
    supportContext: { flow: 'activity', screen: 'home' },
    openedEvent: ANALYTICS_EVENT_NAMES.BORROW_HELP_OPENED,
  },
  refer: {
    subtitle: 'Everything about referring a friend, in plain words',
    items: asHelpItems(REWARDS_FAQ_ITEMS),
    supportContext: { flow: 'rewards', screen: 'rewards' },
    openedEvent: ANALYTICS_EVENT_NAMES.REWARDS_HELP_OPENED,
  },
};
