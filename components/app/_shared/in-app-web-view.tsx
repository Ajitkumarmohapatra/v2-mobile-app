import { useCallback, useMemo, useState } from 'react';

import { X } from 'lucide-react-native';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import type {
  ShouldStartLoadRequest,
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
} from 'react-native-webview/lib/WebViewTypes';

import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { getInAppNavigationAction } from '@/lib/navigation/in-app-browser';
import { logApiError } from '@/lib/observability';

export interface InAppWebViewProps {
  /** The https page to render. Null renders the unavailable state. */
  url: string | null;
  title: string;
  /** Flow name for error reporting. */
  flow: string;
  /** Screen name for error reporting. */
  screen: string;
  /** The provider signalled completion via our own scheme. */
  onComplete: () => void;
  /** The user closed the page, or there is nothing to show. */
  onCancel: () => void;
  /** Non-fatal notice shown above the page, e.g. a failing status poll. */
  notice?: string;
  /** Copy for the state where no valid link is available. */
  unavailableDescription?: string;
}

/**
 * The app's in-app browser for provider journeys (bank mandate, DigiLocker,
 * e-sign).
 *
 * These flows stay inside the app rather than handing off to the system
 * browser: the user keeps our chrome and the visible host, we can block an
 * unsafe redirect, and returning is a close rather than an app switch.
 */
export function InAppWebView({
  url,
  title,
  flow,
  screen,
  onComplete,
  onCancel,
  notice,
  unavailableDescription = 'Please go back and start again to generate a fresh link.',
}: InAppWebViewProps) {
  const [loaded, setLoaded] = useState(false);
  const [fatalError, setFatalError] = useState<string>();
  const [retryCount, setRetryCount] = useState(0);

  // Shown so the user can always see whose page they are entering details on.
  const host = useMemo(() => {
    try {
      return url ? new URL(url).hostname : '';
    } catch {
      return '';
    }
  }, [url]);

  const report = useCallback(
    (cause: unknown, action: string) => {
      logApiError(cause, {
        api: 'in_app_web_view',
        flow,
        screen,
        action,
        safePayload: { is_webview: true },
      });
    },
    [flow, screen],
  );

  const handleNavigation = useCallback(
    (request: ShouldStartLoadRequest): boolean => {
      const action = getInAppNavigationAction(request.url);
      if (action === 'web') return true;
      if (action === 'complete') {
        onComplete();
        return false;
      }
      if (action === 'external') {
        void Linking.openURL(request.url).catch((cause) => {
          report(cause, 'open_external');
          setFatalError("We couldn't open the required app.");
        });
        return false;
      }
      report('blocked_unsafe_redirect', 'block_navigation');
      setFatalError('This redirect could not be opened safely.');
      return false;
    },
    [onComplete, report],
  );

  const handleError = useCallback(
    (event: WebViewErrorEvent) => {
      report(event.nativeEvent.description, 'load_error');
      setFatalError("Couldn't connect. Check your internet and try again.");
    },
    [report],
  );

  const handleHttpError = useCallback(
    (event: WebViewHttpErrorEvent) => {
      report(`HTTP ${event.nativeEvent.statusCode}`, 'http_error');
      setFatalError('This page is temporarily unavailable.');
    },
    [report],
  );

  if (!url) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Go back"
          description={unavailableDescription}
          title="Link unavailable"
          onAction={onCancel}
        />
      </Page>
    );
  }

  if (fatalError) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Try again"
          description={fatalError}
          title="Couldn't load the page"
          onAction={() => {
            setFatalError(undefined);
            setLoaded(false);
            setRetryCount((count) => count + 1);
          }}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="p-0" scrollable={false}>
      <PageHeader
        pageName={title}
        leftContent={
          <Pressable
            accessibilityLabel="Close"
            accessibilityRole="button"
            hitSlop={12}
            onPress={onCancel}
          >
            <NativeWindLucideIcon
              className="text-text-primary"
              icon={X}
              size={24}
              strokeWidth={1.9}
            />
          </Pressable>
        }
      />
      <Text className="px-space-16 pb-space-8 text-center text-xs text-text-tertiary">
        {host}
      </Text>
      <View className="relative flex-1">
        {!loaded ? (
          <View className="absolute inset-0 z-10 items-center justify-center bg-bg-page">
            <ActivityIndicator size="large" />
          </View>
        ) : null}
        {notice ? (
          <Text className="bg-semantic-error-bg px-space-16 py-space-8 text-center text-semantic-error">
            {notice}
          </Text>
        ) : null}
        <WebView
          // Remounting on retry is what actually reloads the page.
          key={`${url}-${retryCount}`}
          displayZoomControls={false}
          domStorageEnabled
          javaScriptEnabled
          originWhitelist={['*']}
          pullToRefreshEnabled={false}
          setBuiltInZoomControls={false}
          setSupportMultipleWindows={false}
          sharedCookiesEnabled
          source={{ uri: url }}
          thirdPartyCookiesEnabled
          onError={handleError}
          onHttpError={handleHttpError}
          onLoadEnd={() => setLoaded(true)}
          onShouldStartLoadWithRequest={handleNavigation}
        />
      </View>
    </Page>
  );
}
