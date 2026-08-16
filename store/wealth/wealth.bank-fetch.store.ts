import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The in-flight ₹1 UPI bank-fetch (Decentro RPD) attempt.
 *
 * Persisted for two reasons:
 * 1. `GET /bank/verification/status` 404s ("No bank verification found") when no
 *    attempt exists, so we must only poll once one has actually been initiated.
 * 2. The UPI link can hand off to another app, backgrounding us — on return the
 *    attempt has to be resumable.
 */
export interface WealthBankFetchSession {
  ownerUserId: string | null;
  ownerGeneration: number | null;
  /** Exact row ids observed before this transaction was initiated. */
  baselineBankAccountIds: string[] | null;
  transactionId: string | null;
  /** ISO date from initiate; polling stops past it. Null when not provided. */
  expiresAt: string | null;
  /**
   * Epoch ms the attempt was initiated at, set by the client.
   *
   * The server's `expiresAt` is optional, so this is what bounds an attempt it
   * omits — without a floor of our own, an abandoned attempt stays "active"
   * forever and every bank screen keeps polling it for the rest of the install.
   */
  startedAt: number | null;
  /**
   * The UPI verification link from initiate.
   *
   * Persisted so a still-pending attempt can be resumed by reopening the same
   * link. `initiate` both fetches and verifies, so calling it again while an
   * attempt is live would open a second ₹1 request against the user's account.
   */
  verificationLink: string | null;
  /**
   * Epoch ms the user came back from the UPI hand-off, with the attempt still
   * unresolved.
   *
   * The ₹1 approval happens in another app, so nothing tells us the user walked
   * away from it — the attempt simply stays `CREATED` until it expires. Their
   * return is the one moment we can observe, and it is what bounds the wait:
   * without it both bank screens sat on "verification in progress" for the
   * whole session, with no way back and nothing to retry.
   */
  returnedAt: number | null;
}

const createEmptyBankFetchSession = (): WealthBankFetchSession => ({
  ownerUserId: null,
  ownerGeneration: null,
  baselineBankAccountIds: null,
  transactionId: null,
  expiresAt: null,
  startedAt: null,
  verificationLink: null,
  returnedAt: null,
});

/**
 * The attempt that just finished, kept after the session is cleared.
 *
 * The bank row is created asynchronously by the RPD_SUCCEEDED listener, so the
 * account list can still be empty when the user reaches the select screen.
 * That screen needs to know an attempt just completed — otherwise it cannot
 * poll (the status endpoint 404s with no attempt) and wrongly reports "no
 * linked bank account" seconds after a successful verification.
 */
export interface WealthBankFetchCompletion {
  ownerUserId: string | null;
  ownerGeneration: number | null;
  baselineBankAccountIds: string[] | null;
  transactionId: string | null;
  /** Epoch ms when the attempt finished. */
  completedAt: number | null;
}

/** How long a completed attempt stays worth polling for. */
export const BANK_FETCH_COMPLETION_TTL_MS = 2 * 60 * 1000;

/**
 * The longest an attempt may stay pollable when initiate returned no expiry.
 *
 * Comfortably past a UPI collect request's own timeout, so this only ever
 * catches attempts the user has abandoned.
 */
export const BANK_FETCH_MAX_SESSION_MS = 15 * 60 * 1000;

const createEmptyCompletion = (): WealthBankFetchCompletion => ({
  ownerUserId: null,
  ownerGeneration: null,
  baselineBankAccountIds: null,
  transactionId: null,
  completedAt: null,
});

interface WealthBankFetchState {
  session: WealthBankFetchSession;
  lastCompletion: WealthBankFetchCompletion;
  _hasHydrated: boolean;

  setHasHydrated: (value: boolean) => void;
  setBankFetchSession: (patch: Partial<WealthBankFetchSession>) => void;
  resetBankFetchSession: () => void;
  /**
   * Take over the attempt the server is actually reporting on.
   *
   * `GET bank/verification/status` answers with the newest attempt for the
   * user, so a transaction id we do not recognise can only mean our own session
   * is stale — a later `initiate` landed and this one was superseded. The link
   * is dropped with it: it belongs to the attempt we just stopped following.
   */
  adoptBankFetchTransaction: (transactionId: string) => void;
  /** The user is back from the UPI hand-off with no verdict yet. */
  markBankFetchReturned: () => void;
  /** Reopening the link starts the wait over. */
  clearBankFetchReturn: () => void;
  /** Record a finished attempt so the select screen can wait for its row. */
  markBankFetchCompleted: (transactionId: string | null) => void;
  clearBankFetchCompletion: () => void;
}

export const useWealthBankFetchStore = create<WealthBankFetchState>()(
  persist(
    (set) => ({
      session: createEmptyBankFetchSession(),
      lastCompletion: createEmptyCompletion(),
      _hasHydrated: false,

      setHasHydrated: (value) => set({ _hasHydrated: value }),
      setBankFetchSession: (patch) =>
        set((state) => ({ session: { ...state.session, ...patch } })),
      resetBankFetchSession: () =>
        set({ session: createEmptyBankFetchSession() }),
      adoptBankFetchTransaction: (transactionId) =>
        set((state) => {
          const id = transactionId.trim();
          if (!id || state.session.transactionId === id) return {};
          return {
            session: {
              ...state.session,
              transactionId: id,
              verificationLink: null,
              startedAt: state.session.startedAt ?? Date.now(),
            },
          };
        }),
      markBankFetchReturned: () =>
        set((state) =>
          state.session.transactionId && state.session.returnedAt == null
            ? { session: { ...state.session, returnedAt: Date.now() } }
            : {},
        ),
      clearBankFetchReturn: () =>
        set((state) => ({ session: { ...state.session, returnedAt: null } })),
      markBankFetchCompleted: (transactionId) =>
        set((state) => ({
          lastCompletion: {
            ownerUserId: state.session.ownerUserId ?? null,
            ownerGeneration: state.session.ownerGeneration ?? null,
            baselineBankAccountIds:
              state.session.baselineBankAccountIds ?? null,
            transactionId,
            completedAt: Date.now(),
          },
        })),
      clearBankFetchCompletion: () =>
        set({ lastCompletion: createEmptyCompletion() }),
    }),
    {
      name: 'wealth-bank-fetch-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        session: state.session,
        lastCompletion: state.lastCompletion,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

/** True when an attempt finished recently enough to still be waiting on. */
export function isBankFetchCompletionFresh(
  completion: WealthBankFetchCompletion,
  now: number = Date.now(),
): boolean {
  if (!completion.completedAt) return false;
  return now - completion.completedAt < BANK_FETCH_COMPLETION_TTL_MS;
}

/** A completed ₹1 attempt remains reconciliation-only until its new row lands. */
export function hasPendingBankFetchReconciliation(
  completion: WealthBankFetchCompletion,
): boolean {
  return completion.completedAt !== null;
}

/**
 * The exact rows that existed before the completed attempt started, read at the
 * moment reconciliation runs.
 *
 * Deliberately imperative. `markBankFetchCompleted` writes this and the success
 * handler is invoked in the same synchronous turn, so a subscribing screen is
 * still holding the pre-completion value when its handler runs — reading that
 * snapshot meant the new row could never be recognised and every successful ₹1
 * fetch reported a failure the user had to retry past.
 *
 * Null for another owner's completion, so one user's baseline can never accept
 * another's list.
 */
export function readBankFetchReconciliationBaseline(
  ownerUserId: string,
): string[] | null {
  const { lastCompletion } = useWealthBankFetchStore.getState();
  if (!ownerUserId || lastCompletion.ownerUserId !== ownerUserId) return null;
  return lastCompletion.baselineBankAccountIds;
}

/**
 * True when a live attempt can be resumed by reopening its link, rather than
 * starting a new one. `initiate` fetches *and* verifies, so re-calling it while
 * an attempt is pending opens a second ₹1 request against the user's account.
 */
export function canResumeBankFetch(
  session: WealthBankFetchSession,
  now: number = Date.now(),
): boolean {
  return (
    Boolean(session.verificationLink) && isBankFetchSessionActive(session, now)
  );
}

/**
 * True when the attempt's own link may be re-opened.
 *
 * Only before the hand-off. Once the user has been to their UPI app and come
 * back without a verdict, that transaction is spent: the payment page shows its
 * own failure, and — because `bank/verification/status` reports the *latest*
 * attempt for the user, refreshed from the provider only while it is the latest
 * — a superseded row can never move again. So the way to retry after a return
 * is a new `initiate`, never this link. Re-opening it is what left users
 * bouncing off a dead "Payment failed" page with no way forward.
 */
export function canReopenBankFetchLink(
  session: WealthBankFetchSession,
  now: number = Date.now(),
): boolean {
  return session.returnedAt == null && canResumeBankFetch(session, now);
}

/**
 * True when an attempt exists and hasn't passed its expiry.
 *
 * An attempt with no usable server expiry falls back to
 * {@link BANK_FETCH_MAX_SESSION_MS} from when the client started it. Trusting
 * the server field alone meant a missing or unparseable `expiresAt` left the
 * attempt active for good: the select screen kept polling a dead transaction
 * and kept showing its in-progress state long after the user had walked away
 * from the add-bank screen.
 */
export function isBankFetchSessionActive(
  session: WealthBankFetchSession,
  now: number = Date.now(),
): boolean {
  if (!session.transactionId) return false;
  const expiry = session.expiresAt
    ? new Date(session.expiresAt).getTime()
    : Number.NaN;
  if (!Number.isNaN(expiry)) return expiry > now;
  // No parseable expiry. A session persisted before `startedAt` existed cannot
  // be dated, and any such attempt long predates this launch — treat it as
  // spent rather than poll it forever.
  if (session.startedAt == null) return false;
  return now - session.startedAt < BANK_FETCH_MAX_SESSION_MS;
}
