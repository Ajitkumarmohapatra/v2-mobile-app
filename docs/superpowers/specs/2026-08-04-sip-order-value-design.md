# SIP Order Value Design

## Problem

The active SIP cards on the dashboard currently display a holding's current
market value. Holdings are fund-scoped and matched by ISIN, so multiple SIP
orders for the same fund display the same value even when each order has
received a different amount of investment.

The app has three distinct amounts that must not be interchanged:

- daily or monthly amount: the recurring debit configured on the order;
- SIP value: the sum successfully debited for that investment order so far;
- current fund value: the current market value of the user's fund holding.

The fund-allocation heading on an active SIP's details page must use the same
order-scoped SIP value. Falling back to the recurring debit would make an
active order's allocation appear to represent only its next instalment.

## Data source and flow

`GET /wealth/transactions` is the source for per-order debits. The backend maps
each investment transaction to its investment-order ID and exposes its amount
and normalized status. The existing `resolveAccumulatedValue` helper filters by
that order ID, excludes withdrawals and failed/incomplete purchases, and
deduplicates repeated transaction states.

The dashboard will fetch the cached transaction list alongside orders,
holdings, and portfolio summary. For each active order it will resolve the
accumulated value from transactions and pass that value to `SipBasketCard`.
The holding remains available for fund-level information, but it will no
longer supply the active SIP card's displayed value.

The SIP details screen will continue using the same helper. Its fund-allocation
card will use the accumulated order value for active SIPs. If the accumulated
value is unavailable, the active details screen will not substitute the
recurring amount as though it were the invested total. Pending setup can still
show where the configured recurring amount will go because no debit exists yet.

## UI behavior

- Active dashboard card: right-side value is the SIP value for that exact
  investment order.
- Card metadata: recurring amount and frequency remain unchanged.
- Multiple SIPs in one fund: each card can show a different SIP value.
- Active SIP without a resolvable debit: omit the right-side value rather than
  display current market value, zero, or recurring amount.
- Active details allocation: use `Where your <SIP value> is invested` and split
  the same SIP value across the fund allocation.
- Pending details allocation: use `Where your <recurring amount> will go`.

## Error and refresh behavior

Transaction loading must not block the rest of the dashboard. A failed or
empty transaction response leaves the order-scoped value unavailable and the
UI fails closed by omitting it. Dashboard retry also refetches transactions so
the card value can recover without restarting the app.

## Regression coverage

Focused tests will prove that:

1. two active orders sharing an ISIN receive their own transaction totals;
2. daily amount and frequency are not used as the accumulated value;
3. failed, processing, and withdrawal rows are excluded;
4. repeated representations of one instalment are not double-counted;
5. an active order with no qualifying debit does not fall back to holding or
   recurring values;
6. the details allocation model uses accumulated value for active orders and
   recurring value only during setup.

Verification will include the focused regression, TypeScript, scoped lint and
format checks, `git diff --check`, and a web export if the repository's current
baseline permits it.

## Scope

This change is frontend-only. It does not alter current fund value calculations
or portfolio totals, and it does not estimate investments from elapsed days or
configured frequency.
