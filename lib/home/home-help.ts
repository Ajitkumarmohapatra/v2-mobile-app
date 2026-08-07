import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { HOME_FAQ_ITEMS } from '@/lib/home/faq-content';
import type { HomeScreenKey } from '@/lib/home/home-screen';
import { REWARDS_FAQ_ITEMS } from '@/lib/rewards';

type AnalyticsEventName =
  (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];

/** Structurally the drawer's `HelpDrawerItem`, declared here so copy stays a
 *  `lib` concern rather than importing a component type into it. */
export interface HomeHelpItem {
  question: string;
  answer: string;
}

export interface HomeHelpConfig {
  subtitle: string;
  items: HomeHelpItem[];
  /** Tags the support escalation in logs. */
  supportContext: { flow: string; screen: string };
  /** Fired when this section's help control is pressed. */
  openedEvent: AnalyticsEventName;
}

/** The FAQ copy carries an id the drawer has no use for. */
const asHelpItems = (
  source: readonly { question: string; answer: string }[],
): HomeHelpItem[] =>
  source.map((item) => ({ question: item.question, answer: item.answer }));

/**
 * Per-section help, for the one drawer the home shell owns.
 *
 * The control lives in the shared header, so what it opens has to be data
 * rather than three drawers mounted behind three copies of the same button.
 */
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
  refer: {
    subtitle: 'Everything about referring a friend, in plain words',
    items: asHelpItems(REWARDS_FAQ_ITEMS),
    supportContext: { flow: 'rewards', screen: 'rewards' },
    openedEvent: ANALYTICS_EVENT_NAMES.REWARDS_HELP_OPENED,
  },
};
