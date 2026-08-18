/**
 * The cancellation request, as a WhatsApp message.
 *
 * There is no self-serve cancellation: `POST /wealth/investment-order/cancel`
 * is not something the app can complete on the user's behalf, so the app does
 * not pretend to. The user is handed to support with the request already
 * written out, and the team processes it from there.
 *
 * Every identifier support needs to act on it is in the message, because the
 * only other thing they receive is a phone number. Bold markers are WhatsApp's
 * own `*text*` syntax — they survive the `wa.me` round trip and make the
 * message skimmable in a support queue.
 */
export interface SipCancellationRequest {
  /** The BlinkMoney user, so support can find the account from the chat. */
  userId: string;
  /** core-server's investment order id — the thing actually being cancelled. */
  orderId: string;
  schemeName: string;
  /** Per-instalment amount, as a number: the message formats it. */
  sipAmount: number;
  /** Already display-cased (`Daily` / `Monthly`), not the raw backend value. */
  frequency: string;
}

export function sipCancellationMessage(params: SipCancellationRequest): string {
  return [
    'Hi BlinkMoney Support,',
    '',
    'I want to cancel my SIP.',
    '',
    `User ID: *${params.userId}*`,
    `Order ID: *${params.orderId}*`,
    `Scheme: *${params.schemeName}*`,
    `SIP Amount: *₹${params.sipAmount.toLocaleString('en-IN')}*`,
    `Frequency: *${params.frequency}*`,
    '',
    'Please help me process this cancellation request.',
  ].join('\n');
}
