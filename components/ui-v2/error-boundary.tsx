import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';
import { logError, recordCrashError } from '@/lib/observability';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';

const headingClass =
  'font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-heading';

const bodyClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

export interface ErrorBoundaryProps {
  children: ReactNode;
  flow?: string;
  screen?: string;
  /**
   * What to show instead of the crashed subtree.
   *
   * Pass a function to receive the reset handler: a boundary that guards one
   * region of a screen — a home dashboard inside the shared shell — needs its
   * own way back without replacing the whole page the way the default does.
   */
  fallback?: ReactNode | ((reset: () => void) => ReactNode);
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const { flow, screen } = this.props;

    logEvent(ANALYTICS_EVENT_NAMES.UI_CRASH, {
      flow: flow ?? null,
      screen: screen ?? null,
    });

    recordCrashError(error, {
      source: 'error_boundary',
      flow,
      screen,
      componentStack: info.componentStack ?? undefined,
    });

    logError(`[ui_crash] ${flow ?? 'app'}/${screen ?? 'unknown'}`, error);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    const { fallback } = this.props;
    if (fallback) {
      return typeof fallback === 'function'
        ? fallback(this.handleReset)
        : fallback;
    }

    return (
      <Page>
        <PageHeader faqPage={FAQPage.APP_ERROR} logo={true} />
        <View className="w-full flex-1 justify-center gap-2">
          <Text className={headingClass}>Something went wrong</Text>
          <Text className={bodyClass}>
            We hit an unexpected problem. Try again — your progress is saved.
          </Text>
        </View>
        <PageFooter>
          <Button size="lg" widthStyle="fill" onPress={this.handleReset}>
            Try again
          </Button>
        </PageFooter>
      </Page>
    );
  }
}
