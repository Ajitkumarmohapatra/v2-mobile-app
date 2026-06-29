import { applyShieldPolicy } from '@/security/privacy-shield';
import { useEffect } from 'react';

/**
 * Applies the screen-capture shield per env policy while mounted.
 * Mount once in the root layout.
 */
export function usePrivacyShield(): void {
  useEffect(() => {
    void applyShieldPolicy();
  }, []);
}
