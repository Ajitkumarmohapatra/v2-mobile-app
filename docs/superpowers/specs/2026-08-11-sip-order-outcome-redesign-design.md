# SIP order outcome redesign

## Goal

Update the V2 SIP success and terminal-failure screens to match the supplied order-confirmation and order-failure references while preserving V2's authoritative order-status, routing, retry, and missing-data behavior.

This is a frontend-only change. It does not add backend fields, hardcode financial values, or infer timestamps the order API does not provide.

## Existing behavior that must remain intact

- The consent result screen polls the exact `investmentOrderId` until the backend reports a terminal outcome.
- Only active or paused statuses render success. Failed or cancelled statuses render the failure screen. Settling and read-error states claim neither outcome.
- Missing order identity and unavailable summary data continue to fail closed instead of rendering synthetic `₹0` values.
- Back from either terminal result goes to Home rather than re-entering the completed consent flow.
- Starting again after a terminal failure must call `startNewSip()`. That function clears the failed order's draft, mandate, consent-payment, and order-scoped KYC state before opening SIP create.
- Existing unrelated worktree changes, including shared Page/Card primitives and SIP details, must not be overwritten.

## Visual direction

Use the reference screens' calm, high-contrast result hierarchy within the existing V2 design system: pale page surface, white cards, strong green success or red failure signal, clear information grouping, generous gaps, and a persistent primary footer action.

Use semantic theme tokens, Mulish typography tokens, shared `Page`, `PageHeader`, `PageFooter`, `Button`, `Card`, and icon helpers. Do not reproduce the reference's device status bar or hardcode its `500` reward coin because V2 has no result-screen reward-balance contract.

## Success state

The existing polling/loading/error shell remains the owner. Once the order is authoritatively live and the summary is available, render these sections in order:

1. A centered success hero using the existing investment-success badge at a larger presentation size, the title `Your SIP is live!`, and the real contribution label. Append the stored goal when present.
2. An `Order timeline` card with three milestones:
   - `SIP activated`, marked complete. Do not display an activation timestamp because the current details response does not expose one.
   - `<amount> will be debited from your bank`, with the real first-payment date when available.
   - `Units allocation`, described as occurring after the first debit is processed. Do not invent an allocation date or SLA.
3. A highlighted balance reminder using the real instalment amount and first-payment date. When the date is unavailable, say `on your investment date` rather than displaying a placeholder date.
4. A `Good to know` card stating that future payments happen automatically and three consecutive failed debits pause the SIP.
5. A `View SIP details` action card. It opens the canonical details route for the exact `investmentOrderId` through `openSipDetails()`.
6. A `Go to home` primary footer action using the existing post-consent Home navigation.

The current founder-video banner and long-term projection are removed from the terminal success result because they are not part of the approved reference hierarchy.

## Failure state

Keep one shared failure component for failures discovered after consent and failures reached through the standalone order-failed route.

Render:

1. The existing V2 page header and support affordance.
2. A white order-summary card with the failed badge, terminal title, real instalment amount, frequency, fund partner marks, and real fund name.
3. A `This might have happened because:` card with an icon header, divider, and red failure markers. Retain the current distinct, non-diagnostic possible reasons rather than copying the reference's duplicated network line.
4. A `Retry` primary footer action. It calls `startNewSip()` and therefore opens a clean SIP create flow; it never resubmits or mutates the terminal order.

Cancelled-order copy remains distinct from failed-order copy, including normalized cancelled-status aliases.

The projection card is removed from terminal failure because it is unrelated to resolving the failed order.

## Component boundaries

- Keep `success-screen.tsx` and `failure-screen.tsx` responsible for queries, terminal-state branching, support visibility, and navigation.
- Keep presentation units in `components/app/wealth/sip/invest/confirm/`, with one focused component per card/hero rather than one oversized result screen.
- Add a small Node-safe presentation helper in `lib/wealth/` only for data transformations that need regression coverage, such as goal display normalization, truthful timeline copy, cancelled-status alias handling, and the terminal failure action model (`start_new_sip`).
- Reuse the existing success/failure badge SVGs, `FundPartnerLogos`, semantic tokens, and Lucide icons. Add no new bitmap assets.

## Data flow

1. The route provides the exact `investmentOrderId`.
2. `useSipOrderOutcome()` owns polling and determines settling, succeeded, or failed.
3. `useSipOrderSummary()` reads the same order and provides amount, frequency, contribution, fund, goal, and first-payment date.
4. The presentation helper converts only those supplied facts into display rows. Missing dates remain omitted or use non-date copy.
5. Result actions route with the exact order ID or use the centralized new-SIP reset function.

No fallback may substitute persisted data from another order.

## Error and lifecycle behavior

- Preserve the current settling screen, poll timeout recovery, status-read error, summary skeleton, and active-with-summary-error states.
- Keep help/support context scoped to `wealth_sip_consent` and the current success/failure screen.
- Keep the footer reachable on compact displays while allowing the body to scroll.
- Avoid adding local status polling, timers, or duplicate query owners inside presentation components.

## Accessibility

- Give the result badge a meaningful accessibility label or mark it decorative when the adjacent title already communicates the outcome.
- Expose timeline state in text, not color alone.
- Use button and link accessibility roles for Retry, Go to home, support, and View SIP details.
- Preserve readable wrapping for long fund names, large font scales, and compact screens.

## Test and verification strategy

Follow a red-green cycle for the Node-safe presentation helper using Node 24's built-in test runner. Cover:

- contribution and optional-goal hero copy;
- timeline copy with and without a first-payment date;
- balance reminder copy with and without a first-payment date;
- cancelled-status aliases;
- the failure presentation selecting `start_new_sip`; the screen maps that action only to the existing `startNewSip()` function.

Then run focused Prettier and ESLint checks on changed files, the focused Node regression, `npm run typecheck`, `npm run web:export`, and `git diff --check`.

Static checks do not prove native layout or external app handoff. Visually inspect success, failure, cancelled, settling, summary-error, compact-width scrolling, and fixed-footer behavior in an available browser or device, and report device/browser verification separately.

## Out of scope

- Backend or core-server response changes.
- Fabricated activation or unit-allocation timestamps.
- Reward balance or coin-header implementation.
- Changes to SIP details content beyond navigating to the existing route.
- Retrying a terminal investment order in place.
