import {
  isSipSetupJourney,
  type SipSetupJourney,
} from '@/lib/navigation/flow-step-policy';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthSipOrderContext {
  investmentOrderId: string | null;
  setupJourney: SipSetupJourney | null;
  updatedAt: number | null;
}

export const SIP_ORDER_CONTEXT_TTL_MS = 24 * 60 * 60 * 1000;

const createEmptyContext = (): WealthSipOrderContext => ({
  investmentOrderId: null,
  setupJourney: null,
  updatedAt: null,
});

interface WealthSipContextState {
  context: WealthSipOrderContext;
  _hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  rememberSipOrder: (
    investmentOrderId: string,
    setupJourney?: SipSetupJourney,
  ) => void;
  clearSipOrder: () => void;
}

export const useWealthSipContextStore = create<WealthSipContextState>()(
  persist(
    (set) => ({
      context: createEmptyContext(),
      _hasHydrated: false,

      setHasHydrated: (value) => set({ _hasHydrated: value }),
      rememberSipOrder: (investmentOrderId, setupJourney) =>
        set((state) => {
          const id = investmentOrderId.trim();
          if (!id) return {};
          const sameOrder = state.context.investmentOrderId === id;
          const journey =
            setupJourney ?? (sameOrder ? state.context.setupJourney : null);
          if (
            sameOrder &&
            journey === state.context.setupJourney &&
            state.context.updatedAt != null &&
            Date.now() - state.context.updatedAt < 60_000
          ) {
            return {};
          }
          return {
            context: {
              investmentOrderId: id,
              setupJourney: journey,
              updatedAt: Date.now(),
            },
          };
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

export function isSipOrderContextFresh(
  context: WealthSipOrderContext,
  now: number = Date.now(),
): boolean {
  if (!context.investmentOrderId?.trim()) return false;
  if (context.updatedAt == null) return false;
  return now - context.updatedAt < SIP_ORDER_CONTEXT_TTL_MS;
}

export function readSipOrderContext(): string {
  const { context } = useWealthSipContextStore.getState();
  return isSipOrderContextFresh(context)
    ? (context.investmentOrderId?.trim() ?? '')
    : '';
}

export function rememberSipOrderContext(
  investmentOrderId: string,
  setupJourney?: SipSetupJourney,
): void {
  useWealthSipContextStore
    .getState()
    .rememberSipOrder(investmentOrderId, setupJourney);
}

export function readSipOrderJourney(
  investmentOrderId: string,
): SipSetupJourney | undefined {
  const id = investmentOrderId.trim();
  if (!id) return undefined;
  const { context } = useWealthSipContextStore.getState();
  if (!isSipOrderContextFresh(context)) return undefined;
  if (context.investmentOrderId?.trim() !== id) return undefined;
  return isSipSetupJourney(context.setupJourney)
    ? context.setupJourney
    : undefined;
}

export function clearSipOrderContext(): void {
  useWealthSipContextStore.getState().clearSipOrder();
}
