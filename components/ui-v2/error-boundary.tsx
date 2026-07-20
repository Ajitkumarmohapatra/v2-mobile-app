import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { logError, recordCrashError } from '@/lib/observability';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

const headingClass = textStyleClassName(mobileTextStyles.h2, {
  colorClass: 'text-text-heading',
});

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

export interface ErrorBoundaryProps {
  children: ReactNode;
  flow?: string;
  screen?: string;
  fallback?: ReactNode;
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
    if (this.props.fallback) return this.props.fallback;

    return (
      <Page scrollable={false}>
        <PageHeader logo={true} />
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
