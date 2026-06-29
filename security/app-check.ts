import appCheck from '@react-native-firebase/app-check';
import { isWeb } from '@/config/env';
import { logError, logInfo } from '@/lib/logging';

/**
 * Firebase App Check — attests that requests come from a genuine app binary.
 * Android uses Play Integrity; iOS uses App Attest with a DeviceCheck fallback.
 */
export async function initAppCheck(): Promise<void> {
  if (isWeb) return;

  try {
    const provider = appCheck().newReactNativeFirebaseAppCheckProvider();
    provider.configure({
      android: { provider: 'playIntegrity' },
      apple: { provider: 'appAttestWithDeviceCheckFallback' },
    });

    await appCheck().initializeAppCheck({
      provider,
      isTokenAutoRefreshEnabled: true,
    });
    logInfo('App Check initialized');
  } catch (err) {
    logError('initAppCheck failed', err);
  }
}
