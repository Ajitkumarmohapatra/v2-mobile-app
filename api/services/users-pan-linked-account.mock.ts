/**
 * MOCK for "which account is this PAN already linked to?".
 *
 * ⚠️ No backend endpoint. `POST /users/pan/verify` rejects a duplicate PAN with a
 * plain `BadRequestException('PAN is already verified for another user')` — it
 * carries no reference to the owning account. The PAN-conflict popup wants a
 * masked mobile so the user knows which number to log in with, so this mock
 * stands in until the backend exposes it.
 * See api/mocks/users-pan-linked-account.get.md.
 */

export interface PanLinkedAccountResponse {
  /** Masked mobile of the account holding this PAN; null when unknown. */
  maskedMobile: string | null;
}

const NETWORK_DELAY_MS = 300;

/**
 * Deterministic stand-in: derives a stable masked number from the PAN so the
 * popup renders a plausible value in dev. Returns null for unknown input, which
 * the popup handles by omitting the number entirely.
 */
export function getPanLinkedAccountMock(
  panNumber: string,
): Promise<PanLinkedAccountResponse> {
  const digits = panNumber.replace(/\D/g, '');
  const lastFour = digits.length >= 4 ? digits.slice(-4) : null;

  return new Promise((resolve) =>
    setTimeout(
      () =>
        resolve({ maskedMobile: lastFour ? `+91 ••••• ${lastFour}` : null }),
      NETWORK_DELAY_MS,
    ),
  );
}
