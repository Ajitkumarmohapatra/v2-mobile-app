import { SecretsService } from '@/config/services/SecretsService';
import { logError, logInfo } from '@/lib/observability/logging';
import { initializeSslPinning } from 'react-native-ssl-public-key-pinning';

/**
 * Configure SSL public-key pinning from the per-env pin map in `config/env.ts`.
 * An empty pin map (e.g. dev) is a no-op so local proxies keep working.
 */
export async function initSslPinning(): Promise<void> {
  const sslPins = SecretsService.get('sslPins');
  const hosts = Object.keys(sslPins);
  if (hosts.length === 0) {
    logInfo('SSL pinning skipped (no pins configured)');
    return;
  }

  try {
    await initializeSslPinning(
      Object.fromEntries(
        hosts.map((host) => [
          host,
          { includeSubdomains: true, publicKeyHashes: sslPins[host] },
        ]),
      ),
    );
    logInfo('SSL pinning enabled', hosts);
  } catch (err) {
    logError('initSslPinning failed', err);
  }
}
