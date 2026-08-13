import type { BankFetchStatus } from '@/api/types/user.types';

/**
 * How long an attempt may stay "in progress" after the user is back from the
 * UPI hand-off.
 *
 * Long enough for a few status polls to land — an approval given right before
 * the switch back still resolves on its own — and short enough that an
 * abandoned attempt turns into something the user can act on straight away.
 */
export const BANK_FETCH_RETURN_GRACE_MS = 12_000;

/**
 * The user came back without a verdict and the grace window is spent.
 *
 * This is the signal that the ₹1 approval was very likely never completed, and
 * therefore that waiting longer is not a plan the user should be held to.
 */
export function hasBankFetchReturnLapsed(
  returnedAt: number | null | undefined,
  now: number = Date.now(),
): boolean {
  if (returnedAt == null) return false;
  return now - returnedAt >= BANK_FETCH_RETURN_GRACE_MS;
}

/**
 * Attempts whose UPI link this app run opened.
 *
 * Android routinely kills the app behind a custom tab and the UPI app on top of
 * it, and the attempt outlives that: it comes back from storage looking exactly
 * like one still being approved. Deliberately not persisted — that is the whole
 * point. A live attempt missing from this set was opened by a process that no
 * longer exists, which means the user has already come back from it.
 */
const openedThisRun = new Set<string>();

export function noteBankFetchOpened(transactionId: string | null): void {
  if (transactionId) openedThisRun.add(transactionId);
}

export function wasBankFetchOpenedThisRun(
  transactionId: string | null,
): boolean {
  return Boolean(transactionId && openedThisRun.has(transactionId));
}

export interface BankFetchPollingOwnership {
  enabled: boolean;
  hydrated: boolean;
  sessionActive: boolean;
  transactionId: string | null;
  settledTransactionId: string | null;
}

/** Exactly one visible owner may poll one live, unsettled transaction. */
export function shouldPollBankFetchStatus(
  state: BankFetchPollingOwnership,
): boolean {
  return (
    state.enabled &&
    state.hydrated &&
    state.sessionActive &&
    Boolean(state.transactionId) &&
    state.transactionId !== state.settledTransactionId
  );
}

/** What a status response means for the attempt we are following. */
export type BankFetchStatusReading =
  /** Nothing usable yet — no attempt, or no response. */
  | { kind: 'idle' }
  /** The response is about our attempt. */
  | { kind: 'apply'; status: BankFetchStatus }
  /** The server is reporting a newer attempt; follow that one instead. */
  | { kind: 'adopt'; transactionId: string; status: BankFetchStatus };

/**
 * Read a status response against the attempt we think we are following.
 *
 * `GET bank/verification/status` takes no transaction: it answers with the
 * newest attempt row for the user. Every `initiate` writes a new row, so a
 * response naming a different transaction has exactly one meaning — our session
 * is the stale one — and exactly one correct answer: adopt it.
 *
 * The previous reading treated that as a failed poll. It cost twice: the status
 * was discarded so nothing could ever settle, *and* the mismatch counted
 * towards a failure budget that ended in a terminal verdict and threw away a
 * live attempt. Both from the server behaving exactly as documented.
 */
export function readBankFetchStatusResponse(input: {
  sessionTransactionId: string | null | undefined;
  responseTransactionId: string | null | undefined;
  status: BankFetchStatus | undefined;
}): BankFetchStatusReading {
  const sessionId = input.sessionTransactionId?.trim();
  const responseId = input.responseTransactionId?.trim();
  if (!sessionId || !responseId || !input.status) return { kind: 'idle' };
  if (sessionId === responseId) {
    return { kind: 'apply', status: input.status };
  }
  return { kind: 'adopt', transactionId: responseId, status: input.status };
}

/**
 * How long a freshly-initiated attempt is protected from being superseded.
 *
 * `initiate` returns a transaction id to us before the read path is guaranteed
 * to see it, so the first polls after a retry can still answer with the
 * *previous* attempt — which the reading above cannot tell apart from a genuine
 * supersession, because the response carries nothing that orders two attempts.
 * Inside this window a mismatch is read as "our row is not visible yet" rather
 * than "our row is stale", which is the only one of the two readings that can
 * be recovered from: the wrong one settles a live attempt with a dead
 * transaction's verdict and costs the user another ₹1 request.
 */
export const BANK_FETCH_ADOPTION_GRACE_MS = 10_000;

/**
 * Whether a differently-identified response may be taken over.
 *
 * Adoption is right for the case it was written for — a later `initiate` really
 * did supersede this session — and wrong for its mirror image, a lagging read of
 * the attempt this one replaced. With no ordering field on the response, these
 * three facts are what separate them:
 *
 *   - an id we have already settled is never newer. It is, by definition, the
 *     attempt we finished with;
 *   - once the server has answered with *our* id, the read path has caught up,
 *     so any later change of id is a real supersession;
 *   - until then, a young attempt is presumed merely invisible, not stale.
 */
export function canAdoptBankFetchTransaction(input: {
  candidateTransactionId: string;
  /** Epoch ms our own attempt was initiated at. */
  sessionStartedAt: number | null | undefined;
  /** The server has already answered with our own transaction id at least once. */
  sessionConfirmed: boolean;
  /** Whether this id has already reached a terminal state in this run. */
  isSettled: (transactionId: string) => boolean;
  now?: number;
}): boolean {
  const candidate = input.candidateTransactionId.trim();
  if (!candidate) return false;
  if (input.isSettled(candidate)) return false;
  if (input.sessionConfirmed) return true;
  if (input.sessionStartedAt == null) return true;
  const now = input.now ?? Date.now();
  return now - input.sessionStartedAt >= BANK_FETCH_ADOPTION_GRACE_MS;
}

/**
 * What a failed status read means.
 *
 * A 404 is the documented answer for "this user has no verification attempt at
 * all" — the session we are holding refers to nothing the server knows about,
 * which is a state to clear, not an error to count. Everything else is a read
 * that failed, and says nothing about the attempt itself.
 */
export function classifyBankFetchPollError(
  status: number | null | undefined,
): 'no_attempt' | 'unreadable' {
  return status === 404 ? 'no_attempt' : 'unreadable';
}
