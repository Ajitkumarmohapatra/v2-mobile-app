import { useEffect } from 'react';
import { applyShieldPolicy } from '@/security/privacy-shield';

/**
 * Applies the screen-capture shield per env policy while mounted.
 * Mount once in the root layout.
 */
export function usePrivacyShield(): void {
  useEffect(() => {
    void applyShieldPolicy();
  }, []);
}
