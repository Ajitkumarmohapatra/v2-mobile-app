import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthConsentPaymentSnapshot {
  investmentOrderId: string | null;
  linkUrl: string | null;
  linkFirstSeenAt: number | null;
  launchedAt: number | null;
  hasLaunchedApp: boolean;
}

const createEmptyConsentPayment = (): WealthConsentPaymentSnapshot => ({
  investmentOrderId: null,
  linkUrl: null,
  linkFirstSeenAt: null,
  launchedAt: null,
  hasLaunchedApp: false,
});

interface WealthConsentPaymentState {
  session: WealthConsentPaymentSnapshot;
  setConsentPaymentSession: (
    patch: Partial<WealthConsentPaymentSnapshot>,
  ) => void;
  resetConsentPaymentSession: () => void;
}

function hasSessionChanged(
  current: WealthConsentPaymentSnapshot,
  patch: Partial<WealthConsentPaymentSnapshot>,
): boolean {
  return Object.entries(patch).some(([key, value]) => {
    const sessionKey = key as keyof WealthConsentPaymentSnapshot;
    return current[sessionKey] !== value;
  });
}

export const useWealthConsentPaymentStore = create<WealthConsentPaymentState>()(
  persist(
    (set) => ({
      session: createEmptyConsentPayment(),

      setConsentPaymentSession: (patch) =>
        set((state) => {
          if (!hasSessionChanged(state.session, patch)) return state;
          return { session: { ...state.session, ...patch } };
        }),
      resetConsentPaymentSession: () =>
        set({ session: createEmptyConsentPayment() }),
    }),
    {
      name: 'wealth-consent-payment-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ session: state.session }),
      version: 3,
      migrate: (persisted) => {
        const legacy = (
          persisted as { session?: Partial<WealthConsentPaymentSnapshot> }
        )?.session;
        return {
          session: {
            ...createEmptyConsentPayment(),
            investmentOrderId: legacy?.investmentOrderId ?? null,
            linkUrl:
              typeof legacy?.linkUrl === 'string' ? legacy.linkUrl : null,
            linkFirstSeenAt:
              typeof legacy?.linkFirstSeenAt === 'number'
                ? legacy.linkFirstSeenAt
                : null,
            launchedAt:
              typeof legacy?.launchedAt === 'number' ? legacy.launchedAt : null,
            hasLaunchedApp: legacy?.hasLaunchedApp === true,
          },
        } as { session: WealthConsentPaymentSnapshot };
      },
    },
  ),
);

export function readConsentPaymentSession(
  investmentOrderId: string,
): WealthConsentPaymentSnapshot | null {
  const { session } = useWealthConsentPaymentStore.getState();
  if (!investmentOrderId || session.investmentOrderId !== investmentOrderId) {
    return null;
  }
  return session;
}

export function rememberPaymentLinkSeen(
  investmentOrderId: string,
  url: string,
  now: number = Date.now(),
): number {
  const id = investmentOrderId?.trim();
  if (!id || !url) return now;

  const held = readConsentPaymentSession(id);
  const firstSeenAt =
    held?.linkUrl === url && held.linkFirstSeenAt != null
      ? held.linkFirstSeenAt
      : now;

  const { session, setConsentPaymentSession, resetConsentPaymentSession } =
    useWealthConsentPaymentStore.getState();
  if (session.investmentOrderId !== id) resetConsentPaymentSession();

  setConsentPaymentSession({
    investmentOrderId: id,
    linkUrl: url,
    linkFirstSeenAt: firstSeenAt,
  });
  return firstSeenAt;
}

export function rememberPaymentHandoff(
  investmentOrderId: string,
  toBrowser: boolean,
  now: number = Date.now(),
): void {
  const id = investmentOrderId?.trim();
  if (!id) return;
  useWealthConsentPaymentStore.getState().setConsentPaymentSession({
    investmentOrderId: id,
    launchedAt: now,
    hasLaunchedApp: toBrowser,
  });
}

export function clearPaymentHandoff(investmentOrderId: string): void {
  if (!readConsentPaymentSession(investmentOrderId)) return;
  useWealthConsentPaymentStore
    .getState()
    .setConsentPaymentSession({ launchedAt: null, hasLaunchedApp: false });
}
