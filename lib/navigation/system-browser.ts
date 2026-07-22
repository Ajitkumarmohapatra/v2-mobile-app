import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { isBrowserUrl, openExternalTarget } from './external-target';

export interface SystemBrowserTheme {
  toolbarColor?: string;
  secondaryToolbarColor?: string;
  controlsColor?: string;
}

const DEFAULT_THEME: Required<SystemBrowserTheme> = {
  toolbarColor: '#FFFFFF',
  secondaryToolbarColor: '#FFFFFF',
  controlsColor: '#00BAFF',
};

export interface OpenSystemBrowserOptions {
  theme?: SystemBrowserTheme;
}

export async function openSystemBrowser(
  url: string,
  { theme }: OpenSystemBrowserOptions = {},
): Promise<WebBrowser.WebBrowserResult> {
  if (!isBrowserUrl(url)) {
    const result = await openExternalTarget(url);

    if (result.kind === 'opened') {
      return { type: 'opened' } as WebBrowser.WebBrowserResult;
    }

    if (result.kind === 'intent_fallback') {
      return openSystemBrowser(result.fallbackUrl, { theme });
    }

    throw new Error('Could not open the target app.');
  }

  const merged = { ...DEFAULT_THEME, ...theme };
  const options: WebBrowser.WebBrowserOpenOptions =
    Platform.OS === 'android'
      ? {
          showInRecents: true,
          createTask: true,
          enableBarCollapsing: false,
          toolbarColor: merged.toolbarColor,
          secondaryToolbarColor: merged.secondaryToolbarColor,
        }
      : {
          dismissButtonStyle: 'close',
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.AUTOMATIC,
          controlsColor: merged.controlsColor,
          readerMode: false,
        };

  return WebBrowser.openBrowserAsync(url, options);
}
