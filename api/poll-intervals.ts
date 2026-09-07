/**
 * Poll cadences that fit inside core-server's per-route rate limits.
 *
 * Every route is capped per minute — `@Throttle` on the controller, or the
 * global default — and the cap is counted per route, not per screen. A poll
 * that ticks faster than its route's budget spends the whole minute's
 * allowance and then earns a 429 with a minute-long `Retry-After`, so a screen
 * that was quietly waiting for a status to settle instead shows "Too many
 * requests" until the window passes.
 *
 * Each value below is its route's budget plus headroom for the one-off reads
 * that share the same screen. They are ceilings imposed by the server, not UX
 * choices: polling faster does not make a status settle sooner, it only makes
 * the wait fail louder.
 */

/**
 * Routes on `UsersController` — 5/min, so 12s is the floor.
 *
 * This is what the bank screen's `bank-accounts/:id/verification-status` poll
 * runs on; at the 2.5s it used to use it burned the minute's budget in 12
 * seconds and locked the route out for the next 60.
 */
export const USERS_STATUS_POLL_MS = 15_000;

/**
 * Watching `users/:id/bank-accounts` for the row a ₹1 verification creates.
 *
 * Slower than the status poll above because it is not the only thing spending
 * this controller's minute: the screen doing the watching also reads the list
 * on the way in and re-reads it on demand. Three polls a minute leaves room for
 * those without ever reaching the cap. The row is written by core-server's RPD
 * listener seconds after the user approves, so a slower look costs nothing but
 * a little latency on a path that is already waiting on a bank.
 */
export const BANK_ROW_WATCH_MS = 20_000;

/** Routes on `WealthController` — the global 20/min, so 3s is the floor. */
export const WEALTH_STATUS_POLL_MS = 4_000;

/**
 * Watching KYC from *behind* the provider WebView, where the poll is a backstop
 * rather than the signal.
 *
 * The journey itself announces its own end: core-server 302s the WebView to
 * `/wealth/kyc/status` once e-sign is submitted, and that is what closes it.
 * This poll exists only for the case where that redirect never lands — a
 * provider that dead-ends, a page the user leaves open. It has minutes to
 * notice, not seconds, and every tick costs a live provider call on the server
 * side, so it runs far slower than a foreground status watch.
 */
export const WEALTH_KYC_REDIRECT_POLL_MS = 20_000;

export const WEALTH_PAYMENT_REDIRECT_POLL_MS = 20_000;

/** `bank/verification/status` — throttled at 30/min, so 2s is the floor. */
export const BANK_STATUS_POLL_MS = 3_000;
