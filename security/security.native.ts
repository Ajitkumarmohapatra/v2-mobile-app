import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { logWarn } from '@/lib/observability/logging';
import { initAppCheck } from '@/security/app-check';
import { detectDeviceIntegrity } from '@/security/jailbreak';
import { applyShieldPolicy } from '@/security/privacy-shield';
import { initSslPinning } from '@/security/ssl-pinning';

export interface SecurityResult {
  integrityCompromised: boolean;
  blocked: boolean;
}

/**
 * Native security bootstrap. Runs transport pinning, App Check attestation,
 * device-integrity detection and the screen-capture shield.
 *
 * Returns whether the app should hard-block (compromised device in an env that
 * enforces it). The caller decides how to surface the block.
 */
export async function initializeSecurity(): Promise<SecurityResult> {
  const enforceJailbreakBlock = ConfigService.getBool(
    CONFIG_KEYS.enforceJailbreakBlock,
    false,
  );

  await initSslPinning();
  await initAppCheck();
  await applyShieldPolicy();

  const integrity = detectDeviceIntegrity();
  if (integrity.isCompromised) {
    logWarn('Device integrity check failed', integrity);
  }

  return {
    integrityCompromised: integrity.isCompromised,
    blocked: enforceJailbreakBlock && integrity.isCompromised,
  };
}
