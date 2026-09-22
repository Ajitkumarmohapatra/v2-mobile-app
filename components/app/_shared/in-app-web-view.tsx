import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { Dialog } from '@/components/ui-v2/dialog';
import { KeyboardAvoidingView } from '@/components/ui-v2/keyboard';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { SCREEN_BACK_PRIORITY, useScreenBackHandler } from '@/hooks/shared';
import { withHideDownloadCta } from '@/lib/navigation/app-web-url';
import { openExternalTarget } from '@/lib/navigation/external-target';
import {
  getInAppNavigationDecision,
  type InAppNavigationDecision,
} from '@/lib/navigation/in-app-browser';
import { useLatestRef } from '@/lib/utils';
import { X } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import type {
  ShouldStartLoadRequest,
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
  WebViewOpenWindowEvent,
} from 'react-native-webview/lib/WebViewTypes';

/** Keep provider portals from downgrading or rejecting an embedded WebView. */
function getAppWebViewUserAgent(): string {
  if (Platform.OS === 'ios') {
    return 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  }
  return 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
}

function hostFromUrl(uri: string): string {
  try {
    return new URL(uri).hostname || uri;
  } catch {
    return uri;
  }
}

function schemeFromUrl(uri: string): string {
  return (
    uri
      .trim()
      .match(/^([a-z][a-z0-9+.-]*):/i)?.[1]
      ?.toLowerCase() ?? ''
  );
}

export interface InAppWebViewProps {
  url: string;
  returnScheme: string;
  returnParamKeys: readonly string[];
  title: string;
  onComplete: (params: Record<string, string>) => void;
  getCompletionParams?: (url: string) => Record<string, string> | null;
  onDismiss: () => void;
  onFatalError?: (error: Error) => void;
  onContinueInBrowser?: () => void | Promise<void>;
  onExternalAppOpened?: (url: string) => void;
  /** Non-fatal provider-status notice; does not alter WebView navigation. */
  notice?: string;
  /** Accepted for parity with V1's web implementation. */
  preferInlineFrame?: boolean;
}

/**
 * V1-compatible in-app WebView for mandate, DigiLocker/e-sign, and legal pages.
 * Flow-level polling and navigation remain the caller's responsibility.
 */
export function InAppWebView({
  url,
  returnScheme,
  returnParamKeys,
  title,
  onComplete,
  getCompletionParams,
  onDismiss,
  onFatalError,
  onContinueInBrowser,
  onExternalAppOpened,
  notice,
}: InAppWebViewProps) {
  const completionRef = useRef(false);
  const externalTargetsInFlight = useRef(new Set<string>());
  const onExternalAppOpenedRef = useLatestRef(onExternalAppOpened);
  const [displayUrl, setDisplayUrl] = useState(() => withHideDownloadCta(url));
  // A new target from the caller replaces whatever the view navigated to.
  const [requestedUrl, setRequestedUrl] = useState(url);
  if (requestedUrl !== url) {
    setRequestedUrl(url);
    setDisplayUrl(withHideDownloadCta(url));
  }
  const [firstLoadDone, setFirstLoadDone] = useState(false);
  const [fatalMessage, setFatalMessage] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [noExternalAppVisible, setNoExternalAppVisible] = useState(false);

  // Laid over the screen that opened it, so Back closes this view first — and
  // says so, rather than depending on whether the host rendered it on its first
  // pass or only later.
  useScreenBackHandler(onDismiss, { priority: SCREEN_BACK_PRIORITY.overlay });

  const maskedHost = useMemo(() => hostFromUrl(displayUrl), [displayUrl]);
  const userAgent = useMemo(() => getAppWebViewUserAgent(), []);

  const runComplete = useCallback(
    (params: Record<string, string>) => {
      if (completionRef.current) return;
      completionRef.current = true;
      onComplete(params);
    },
    [onComplete],
  );

  const decideNavigation = useCallback(
    (navUrl: string): InAppNavigationDecision =>
      getInAppNavigationDecision(navUrl, {
        returnScheme,
        returnParamKeys,
        getCompletionParams,
      }),
    [getCompletionParams, returnParamKeys, returnScheme],
  );

  const openExternal = useCallback(
    (targetUrl: string) => {
      if (externalTargetsInFlight.current.has(targetUrl)) return;
      externalTargetsInFlight.current.add(targetUrl);

      void openExternalTarget(targetUrl)
        .then((result) => {
          if (result.kind === 'intent_fallback') {
            const fallbackDecision = decideNavigation(result.fallbackUrl);
            if (fallbackDecision.action === 'complete') {
              runComplete(fallbackDecision.params);
            } else if (fallbackDecision.action === 'web') {
              setDisplayUrl(withHideDownloadCta(fallbackDecision.url));
            }
          } else if (result.kind === 'failed') {
            logEvent(ANALYTICS_EVENT_NAMES.EXTERNAL_APP_OPEN_FAILED, {
              scheme: result.scheme,
              requested: schemeFromUrl(targetUrl),
              via: result.via,
              page: title,
              platform: Platform.OS,
            });
            setNoExternalAppVisible(true);
          } else if (result.kind === 'opened') {
            logEvent(ANALYTICS_EVENT_NAMES.EXTERNAL_APP_OPENED, {
              scheme: result.scheme,
              requested: schemeFromUrl(targetUrl),
              via: result.via,
              page: title,
              platform: Platform.OS,
            });
            onExternalAppOpenedRef.current?.(targetUrl);
          }
        })
        .finally(() => {
          externalTargetsInFlight.current.delete(targetUrl);
        });
    },
    [decideNavigation, onExternalAppOpenedRef, runComplete, title],
  );

  const applyNavigationDecision = useCallback(
    (
      decision: InAppNavigationDecision,
      source: 'current-window' | 'new-window',
    ): boolean => {
      if (decision.action === 'complete') {
        runComplete(decision.params);
        return false;
      }

      if (decision.action === 'external') {
        openExternal(decision.url);
        return false;
      }

      if (decision.action === 'block') return false;

      const tagged = withHideDownloadCta(decision.url);
      if (source === 'new-window' || tagged !== decision.url) {
        setDisplayUrl(tagged);
        return false;
      }

      return true;
    },
    [openExternal, runComplete],
  );

  const onShouldStartLoadWithRequest = useCallback(
    (event: ShouldStartLoadRequest): boolean =>
      applyNavigationDecision(decideNavigation(event.url), 'current-window'),
    [applyNavigationDecision, decideNavigation],
  );

  const onOpenWindow = useCallback(
    (event: WebViewOpenWindowEvent) => {
      applyNavigationDecision(
        decideNavigation(event.nativeEvent.targetUrl),
        'new-window',
      );
    },
    [applyNavigationDecision, decideNavigation],
  );

  const onNavigationStateChange = useCallback(
    (navigation: WebViewNavigation) => {
      if (!navigation.url || completionRef.current) return;
      // Fallback only: primary navigation and every OS handoff are owned by
      // onShouldStartLoadWithRequest/onOpenWindow. Some provider redirects are
      // reported only after state changes, so completion is re-checked here.
      const decision = decideNavigation(navigation.url);
      if (decision.action === 'complete') runComplete(decision.params);
    },
    [decideNavigation, runComplete],
  );

  const handleRetry = useCallback(() => {
    completionRef.current = false;
    setFatalMessage(null);
    setFirstLoadDone(false);
    setRetryCount((count) => count + 1);
  }, []);

  const onError = useCallback(
    (event: WebViewErrorEvent) => {
      const raw = event.nativeEvent.description ?? 'WebView error';
      setFatalMessage('network');
      onFatalError?.(new Error(raw));
    },
    [onFatalError],
  );

  const onHttpError = useCallback(
    (event: WebViewHttpErrorEvent) => {
      const code = event.nativeEvent.statusCode;
      setFatalMessage(code >= 500 ? 'server' : 'unavailable');
      onFatalError?.(new Error(`HTTP ${code}`));
    },
    [onFatalError],
  );

  if (fatalMessage) {
    const errorCopy =
      fatalMessage === 'network'
        ? "Couldn't connect. Check your internet and try again."
        : fatalMessage === 'server'
          ? 'Something went wrong on our end. Please try again.'
          : 'This page is unavailable. Please go back and try again.';

    return (
      <SafeAreaView
        className="w-full flex-1 bg-bg-card px-4"
        edges={['top', 'bottom']}
      >
        <View className="flex-1">
          <WebViewHeader title={title} onDismiss={onDismiss} />
          <View className="flex-1 items-center justify-center gap-4 px-6">
            <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-primary">
              {errorCopy}
            </Text>
            <View className="w-full gap-3">
              <Pressable
                accessibilityRole="button"
                className="w-full items-center  rounded-xl  bg-brand-accent px-6 py-3"
                onPress={handleRetry}
              >
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-on-accent">
                  Try again
                </Text>
              </Pressable>
              {onContinueInBrowser ? (
                <Pressable
                  accessibilityRole="button"
                  className="w-full items-center  rounded-xl  border border-border-subtle bg-bg-card px-6 py-3"
                  onPress={() => void onContinueInBrowser()}
                >
                  <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                    Continue in browser
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                className="w-full items-center px-6 py-2"
                onPress={onDismiss}
              >
                <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                  Go back
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg-card" edges={['top', 'bottom']}>
      <WebViewHeader host={maskedHost} title={title} onDismiss={onDismiss} />
      <KeyboardAvoidingView behavior="padding" className="relative flex-1">
        {!firstLoadDone ? (
          <View className="absolute inset-0 z-10 items-center justify-center bg-bg-card/80">
            <ActivityIndicator color="#00BAFF" size="large" />
          </View>
        ) : null}
        {notice ? (
          <Text className="bg-semantic-error-bg px-4 py-2 text-center text-mobile-body-text leading-[150%] text-semantic-error">
            {notice}
          </Text>
        ) : null}
        <WebView
          key={`${displayUrl}-${retryCount}`}
          displayZoomControls={false}
          domStorageEnabled
          incognito={false}
          javaScriptEnabled
          originWhitelist={['*']}
          pullToRefreshEnabled={false}
          setBuiltInZoomControls={false}
          setSupportMultipleWindows
          sharedCookiesEnabled
          source={{ uri: displayUrl }}
          thirdPartyCookiesEnabled={Platform.OS === 'android'}
          userAgent={userAgent}
          onError={onError}
          onHttpError={onHttpError}
          onLoadEnd={() => setFirstLoadDone(true)}
          onNavigationStateChange={onNavigationStateChange}
          onOpenWindow={onOpenWindow}
          onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        />
      </KeyboardAvoidingView>

      <Dialog
        open={noExternalAppVisible}
        onClose={() => setNoExternalAppVisible(false)}
      >
        <View className="gap-4">
          <View className="gap-2">
            <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
              No app opened
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              {onContinueInBrowser
                ? 'No app opened from this link. You can continue in your browser instead.'
                : 'No app opened from this link. Check that the app you picked is installed, or go back and choose another one.'}
            </Text>
          </View>
          <View className="flex-row gap-2">
            <Pressable
              accessibilityRole="button"
              className="flex-1 items-center justify-center  rounded-xl  border border-border-subtle bg-bg-card px-4 py-4"
              onPress={() => setNoExternalAppVisible(false)}
            >
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                Stay in app
              </Text>
            </Pressable>
            {onContinueInBrowser ? (
              <Pressable
                accessibilityRole="button"
                className="flex-1 items-center justify-center  rounded-xl  bg-brand-accent px-4 py-4"
                onPress={() => {
                  setNoExternalAppVisible(false);
                  void onContinueInBrowser();
                }}
              >
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-on-accent">
                  Continue in browser
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Dialog>
    </SafeAreaView>
  );
}

interface WebViewHeaderProps {
  title: string;
  host?: string;
  onDismiss: () => void;
}

function WebViewHeader({ title, host, onDismiss }: WebViewHeaderProps) {
  return (
    <View className="border-border-default flex-row items-center justify-between border-b px-4 py-3">
      <Pressable
        accessibilityLabel="Close"
        accessibilityRole="button"
        className="p-1"
        hitSlop={12}
        onPress={onDismiss}
      >
        <NativeWindLucideIcon
          className="text-text-primary"
          icon={X}
          size={24}
        />
      </Pressable>
      <View className="max-w-[70%] items-center">
        <Text
          className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {title}
        </Text>
        {host ? (
          <Text
            className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary"
            numberOfLines={1}
          >
            {host}
          </Text>
        ) : null}
      </View>
      <View className="w-7" />
    </View>
  );
}
