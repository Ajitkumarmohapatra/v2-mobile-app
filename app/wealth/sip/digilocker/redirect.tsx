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

import { FeedbackState } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useKycRedirectFlow } from '@/hooks/wealth/sip/digilocker';
import { logApiError } from '@/lib/observability';
import { getKycRedirectNavigationAction } from '@/lib/wealth/kyc-flow';

const FLOW = 'wealth_kyc';

function KycRedirectFlow() {
  const flow = useKycRedirectFlow();
  const [loaded, setLoaded] = useState(false);
  const [fatalError, setFatalError] = useState<string>();
  const [retryCount, setRetryCount] = useState(0);

  const host = useMemo(() => {
    try {
      return flow.url ? new URL(flow.url).hostname : '';
    } catch {
      return '';
    }
  }, [flow.url]);

  const reportBrowserError = useCallback((cause: unknown, action: string) => {
    logApiError(cause, {
      api: 'kyc_redirect',
      flow: FLOW,
      screen: 'kyc_redirect',
      action,
      safePayload: { is_webview: true },
    });
  }, []);

  const handleNavigation = useCallback(
    (request: ShouldStartLoadRequest): boolean => {
      const action = getKycRedirectNavigationAction(request.url);
      if (action === 'web') return true;
      if (action === 'complete') {
        flow.finish();
        return false;
      }
      if (action === 'external') {
        void Linking.openURL(request.url).catch((cause) => {
          reportBrowserError(cause, 'open_external');
          setFatalError("We couldn't open the required app.");
        });
        return false;
      }
      reportBrowserError('blocked_unsafe_redirect', 'block_navigation');
      setFatalError('This redirect could not be opened safely.');
      return false;
    },
    [flow, reportBrowserError],
  );

  const handleError = useCallback(
    (event: WebViewErrorEvent) => {
      reportBrowserError(event.nativeEvent.description, 'load_error');
      setFatalError("Couldn't connect. Check your internet and try again.");
    },
    [reportBrowserError],
  );

  const handleHttpError = useCallback(
    (event: WebViewHttpErrorEvent) => {
      reportBrowserError(`HTTP ${event.nativeEvent.statusCode}`, 'http_error');
      setFatalError('This verification page is temporarily unavailable.');
    },
    [reportBrowserError],
  );

  if (!flow.url) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Go back"
          description="Restart KYC to generate a fresh verification link."
          title="Verification link unavailable"
          onAction={flow.cancel}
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
          title="Couldn't load verification"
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
        pageName={flow.title}
        leftContent={
          <Pressable
            accessibilityLabel="Close verification"
            accessibilityRole="button"
            hitSlop={12}
            onPress={flow.cancel}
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
        {flow.statusError ? (
          <Text className="bg-semantic-error-bg px-space-16 py-space-8 text-center text-semantic-error">
            {flow.statusError}
          </Text>
        ) : null}
        <WebView
          key={`${flow.url}-${retryCount}`}
          displayZoomControls={false}
          domStorageEnabled
          javaScriptEnabled
          originWhitelist={['*']}
          pullToRefreshEnabled={false}
          setBuiltInZoomControls={false}
          setSupportMultipleWindows={false}
          sharedCookiesEnabled
          source={{ uri: flow.url }}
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

export default function KycRedirectScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="kyc_redirect">
      <KycRedirectFlow />
    </ErrorBoundary>
  );
}
