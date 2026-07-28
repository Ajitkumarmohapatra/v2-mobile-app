import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Per-recipient OTP lockout.
 *
 * The attempt counter used to live in component state, so it was keyed to the
 * mounted screen rather than to the number being verified: "change number" →
 * re-enter the same number cleared the block, and so did a plain resend.
 *
 * Keying by recipient and persisting it means the block survives a
 * change-number round trip, a screen remount, and an app restart.
 *
 * IMPORTANT: this is a client-side UX control, not a security boundary. It is
 * trivially defeated by clearing app storage, reinstalling, or calling the API
 * directly. `core-server` counts attempts per OTP record and resets them on
 * every newly generated code, and its only rate limit is a global per-IP
 * throttle — so real enforcement has to be added server-side, per recipient.
 */

/** How long a recipient stays blocked after exhausting its attempts. */
export const OTP_LOCKOUT_MS = 15 * 60 * 1000;

interface OtpLockoutState {
  /** recipient key → epoch ms until which it is blocked. */
  lockedUntil: Record<string, number>;
  _hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  lock: (key: string, until: number) => void;
  /** Drop a recipient's block. Only for a genuinely verified recipient. */
  clear: (key: string) => void;
}

export const useOtpLockoutStore = create<OtpLockoutState>()(
  persist(
    (set) => ({
      lockedUntil: {},
      _hasHydrated: false,
      setHasHydrated: (value) => set({ _hasHydrated: value }),
      lock: (key, until) =>
        set((state) => ({
          lockedUntil: { ...state.lockedUntil, [key]: until },
        })),
      clear: (key) =>
        set((state) => {
          if (!(key in state.lockedUntil)) return state;
          const next = { ...state.lockedUntil };
          delete next[key];
          return { lockedUntil: next };
        }),
    }),
    {
      name: 'otp-lockout-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ lockedUntil: state.lockedUntil }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

/** Stable key for a recipient, so formatting differences cannot split it. */
export function otpLockoutKey(
  channel: 'mobile' | 'email',
  recipient: string,
): string {
  const value = String(recipient ?? '').trim();
  if (channel === 'mobile') {
    // Compare on the national number: +919876543210, 919876543210 and
    // 9876543210 must all resolve to the same lock.
    const digits = value.replace(/\D/g, '');
    return `mobile:${digits.slice(-10)}`;
  }
  return `email:${value.toLowerCase()}`;
}
