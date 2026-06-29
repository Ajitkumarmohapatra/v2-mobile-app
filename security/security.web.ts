import type { SecurityResult } from '@/security/security.native';

/** Web has no native attestation surface — security bootstrap is a no-op. */
export async function initializeSecurity(): Promise<SecurityResult> {
  return { integrityCompromised: false, blocked: false };
}
