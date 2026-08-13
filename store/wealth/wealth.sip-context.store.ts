import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The order the user is currently setting up, remembered off the route.
 *
 * SIP identity lives in the URL — that stays the contract. This is the safety
 * net under it: a screen entered without the parameter (a dropped param on an
 * external return, a route rebuilt by the navigator, a cold start on a deep
 * link) can recover the order it belongs to instead of failing closed to Home
 * and stranding a half-finished SIP.
 *
 * It is deliberately *not* a second source of truth:
 *   - written only when a route actually carries an id,
 *   - read only by screens that opt in ({@link useSipInvestmentOrderRoute}'s
 *     `fallbackToContext`), never by the amount screen — handing that screen a
 *     remembered id is what turns a new SIP into an edit of the previous one,
 *   - dropped by `resetSipDraftForNewOrder` and stale after
 *     {@link SIP_ORDER_CONTEXT_TTL_MS}, so it can never name last week's order.
 */
export interface WealthSipOrderContext {
  investmentOrderId: string | null;
  /** Epoch ms the id was last seen in a route. */
  updatedAt: number | null;
}

/**
 * How long a remembered id may still stand in for a missing route parameter.
 *
 * Long enough to cover an interrupted setup resumed the same day — including
 * one parked behind a UPI app overnight — and short enough that an abandoned
 * order can never re-attach itself to a later session.
 */
export const SIP_ORDER_CONTEXT_TTL_MS = 24 * 60 * 60 * 1000;

const createEmptyContext = (): WealthSipOrderContext => ({
  investmentOrderId: null,
  updatedAt: null,
});

interface WealthSipContextState {
  context: WealthSipOrderContext;
  _hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  /** Record the order a route just named. */
  rememberSipOrder: (investmentOrderId: string) => void;
  clearSipOrder: () => void;
}

export const useWealthSipContextStore = create<WealthSipContextState>()(
  persist(
    (set) => ({
      context: createEmptyContext(),
      _hasHydrated: false,

      setHasHydrated: (value) => set({ _hasHydrated: value }),
      rememberSipOrder: (investmentOrderId) =>
        set((state) => {
          const id = investmentOrderId.trim();
          if (!id) return {};
          // Re-stamping on every render would keep a dead context alive forever;
          // the id only has to be re-dated when it actually changes or when the
          // stamp is old enough to matter.
          if (
            state.context.investmentOrderId === id &&
            state.context.updatedAt != null &&
            Date.now() - state.context.updatedAt < 60_000
          ) {
            return {};
          }
          return { context: { investmentOrderId: id, updatedAt: Date.now() } };
        }),
      clearSipOrder: () => set({ context: createEmptyContext() }),
    }),
    {
      name: 'wealth-sip-context-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ context: state.context }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

/** True while a remembered id is recent enough to speak for the current setup. */
export function isSipOrderContextFresh(
  context: WealthSipOrderContext,
  now: number = Date.now(),
): boolean {
  if (!context.investmentOrderId?.trim()) return false;
  if (context.updatedAt == null) return false;
  return now - context.updatedAt < SIP_ORDER_CONTEXT_TTL_MS;
}

/** The remembered order id, or `''` when there is no usable one. */
export function readSipOrderContext(): string {
  const { context } = useWealthSipContextStore.getState();
  return isSipOrderContextFresh(context)
    ? (context.investmentOrderId?.trim() ?? '')
    : '';
}

export function rememberSipOrderContext(investmentOrderId: string): void {
  useWealthSipContextStore.getState().rememberSipOrder(investmentOrderId);
}

export function clearSipOrderContext(): void {
  useWealthSipContextStore.getState().clearSipOrder();
}
