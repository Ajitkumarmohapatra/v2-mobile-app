# BlinkMoney Wealth Haptic and Error Feedback Design

## Purpose

Build a restrained tactile feedback language for BlinkMoney Wealth. Feedback
must make direct manipulation and important financial outcomes feel responsive
without turning API traffic, navigation, loading, polling, or ordinary buttons
into vibration events.

The system covers Wealth onboarding, verification, SIP setup, KYC, bank
linking, mandate setup, investment completion, the Wealth dashboard,
redemption, and SIP cancellation. LAMF, Borrow, Borrow entry surfaces, Rewards,
and unrelated modules are excluded.

## External design guidance

The design follows these public platform and payment principles:

- Apple: use documented system haptic meanings, keep a clear causal link to the
  action, synchronize tactile and visual feedback, use short discrete events,
  and avoid overuse.
- Android: prefer action-oriented `HapticFeedbackConstants`, use clear native
  effects, correlate strength with importance and frequency, and choose silence
  instead of a buzzy legacy fallback.
- Expo SDK 55: use `performAndroidHapticsAsync` for native Android semantics;
  generic `impactAsync` and `notificationAsync` use `Vibrator` on Android.
- Payment UX: keep validation actionable and contextual, distinguish pending
  from completed transactions, and reserve completion feedback for significant
  verified outcomes.

References:

- https://developer.apple.com/design/human-interface-guidelines/playing-haptics
- https://developer.apple.com/design/human-interface-guidelines/feedback
- https://developer.apple.com/design/human-interface-guidelines/apple-pay
- https://developer.android.com/develop/ui/views/haptics/haptics-principles
- https://developer.android.com/develop/ui/views/haptics/haptics-apis
- https://docs.expo.dev/versions/v55.0.0/sdk/haptics/
- https://developers.google.com/pay/api/web/guides/ux-best-practices
- https://docs.stripe.com/payments/accept-a-payment?platform=react-native

No claim is made about proprietary haptic implementations inside individual
banking, investing, or wallet applications.

## Interaction classification

Every feedback decision belongs to one of three categories:

1. Direct manipulation: the user changed a discrete selection or deliberately
   confirmed a financial action. A light Selection or Confirm cue can be used.
2. User-visible outcome: a current user action meaningfully completed or failed
   and the outcome is being shown. Success or Error can be used.
3. Passive/system event: data loaded, refetched, polled, redirected, mounted, or
   rehydrated. It remains silent.

Silence is the default. A haptic must have one semantic owner and must not be
derived merely from a render-time boolean.

## Architecture

Create one feedback module with two independent responsibilities:

```text
lib/feedback/
  haptics.ts
  use-shake.ts
  index.ts
```

`haptics.ts` exposes only:

```ts
haptics.selection();
haptics.confirm();
haptics.success();
haptics.warning();
haptics.error();
```

Every method is synchronous to its caller, fire-and-forget internally, safe on
unsupported devices, and unable to affect validation, API calls, state,
navigation, or transaction processing. Web is a no-op. Native-call rejections
are swallowed.

Shared controls are silent by default. Feature owners explicitly invoke a
semantic method after confirming that a real interaction or outcome occurred.
No screen imports `expo-haptics` directly.

`use-shake.ts` provides a visual-only `useShake` hook. It never invokes a
haptic. This lets one failed submission emit one Error haptic while only the
first actionable invalid field shakes.

## Native mapping

| Semantic  | iOS                  | Android                       |
| --------- | -------------------- | ----------------------------- |
| Selection | `selectionAsync()`   | `AndroidHaptics.Segment_Tick` |
| Confirm   | Medium impact        | `AndroidHaptics.Confirm`      |
| Success   | Success notification | `AndroidHaptics.Confirm`      |
| Warning   | Warning notification | `AndroidHaptics.Reject`       |
| Error     | Error notification   | `AndroidHaptics.Reject`       |

Warning is intentionally rare. Android has no distinct warning constant in the
installed Expo vocabulary, so Reject is used only for a consequential negative
confirmation. If an Android native haptic is unavailable or rejects, the
system stays silent instead of falling back to a legacy waveform.

## Shake design

Shake is an accent for locating an immediately actionable field, not a generic
error animation.

The motion is horizontal and approximately 300ms:

```text
0 -> -6 -> +6 -> -4 -> +4 -> 0
```

It uses fixed timing segments, no spring, no bounce, and no layout change. The
shared value is reset before every trigger so it can repeat safely. When Reduce
Motion is enabled the animation is skipped; all visual error state and copy
remain present.

Use shake for:

- invalid mobile submission;
- invalid email submission;
- rejected OTP as one group;
- submitted invalid amount;
- PAN identity/name mismatch;
- the first actionable field in a larger invalid form.

Do not shake for network errors, server errors, timeouts, provider outages,
polling failures, bank-fetch failures, mandate failures, transaction failures,
whole screens, buttons, headers, or multiple fields simultaneously.

## Validation flow

Form submission follows this order:

```text
submit
-> validate all fields
-> mark invalid fields visually
-> focus or scroll to the first actionable invalid field
-> optionally shake that first field
-> emit one Error haptic
```

Inputs render their current border, copy, helper text, and accessibility state.
They do not infer tactile feedback from the presence of an `error` prop. A
repeatable submission signal, not component remounting, drives shake.

Consent and declaration checkboxes remain silent. Business validation and
consent requirements are unchanged.

## Lifecycle ownership

Feedback is owned by causal transitions:

| Event                              | Owner                                 |
| ---------------------------------- | ------------------------------------- |
| Intent or discrete option changed  | Selection handler                     |
| Local form validation rejected     | Submit handler                        |
| OTP verification rejected          | Verification result handler           |
| OTP/PAN/email explicitly completed | Explicit completion transition        |
| Final investment/redemption press  | Financial confirmation CTA            |
| Investment/redemption completed    | Current attempt completion transition |
| Mandate/KYC terminal outcome       | Active attempt settlement owner       |
| Cancellation requested             | Final destructive CTA                 |
| Cancellation completed/failed      | Cancellation result handler           |

The following are never owners:

- component mount or navigation focus;
- `isSuccess`, `isError`, or data-presence effects;
- cached or restored terminal state;
- WebView open, callback, redirect, or deep link receipt;
- polling start, tick, pending response, or refetch;
- loading, splash, skeleton, video, or background refresh.

An already-complete state loaded from the server or local store is rendered
silently. Terminal feedback is emitted only when the active attempt owned by
the current flow moves from nonterminal to terminal while its outcome is being
presented.

## Source-of-truth feedback matrix

| Flow and interaction                                  | Visual feedback                                       | Haptic          | Owner and rationale                   |
| ----------------------------------------------------- | ----------------------------------------------------- | --------------- | ------------------------------------- |
| Intent changes to a different option                  | Selected card                                         | Selection       | Selection handler; real state change  |
| Intent option already selected                        | No change                                             | None            | No transition                         |
| Mobile typing                                         | Input value                                           | None            | Text entry                            |
| Invalid mobile submitted                              | Inline error and field shake                          | Error           | Submit handler; actionable validation |
| Valid mobile submitted                                | Loading and OTP transition                            | None            | Ordinary request                      |
| OTP typing/autofill                                   | OTP cells                                             | None            | Text entry                            |
| Mobile OTP rejected                                   | OTP error and group shake                             | Error           | Verification result                   |
| Mobile OTP explicitly completed                       | Verified transition                                   | Success         | Current completion transition         |
| Splash/loading screen                                 | Existing loading visual                               | None            | Passive lifecycle                     |
| Frequency, goal, fund, or investment day changes      | Selected state                                        | Selection       | Discrete choice handler               |
| Quick amount or plus/minus changes the value          | Updated value                                         | Selection       | Discrete adjustment                   |
| Continuous slider movement                            | Thumb/value movement                                  | None            | Avoid continuous feedback             |
| Configured slider detent changes                      | Snap visual                                           | Selection       | Meaningful discrete detent            |
| Invalid SIP amount submitted                          | Inline error and amount-card shake                    | Error           | Submit handler                        |
| PAN/profile fetch or form entry                       | Loading/form visual                                   | None            | Passive API/navigation                |
| Invalid PAN form submitted                            | Inline errors; focus and optional first-field shake   | Error           | Submit handler                        |
| PAN name/identity mismatch                            | Name error and field shake                            | Error           | Actionable provider rejection         |
| PAN network/server failure                            | Error/retry state                                     | Error           | Immediately surfaced attempt failure  |
| PAN explicitly verified                               | Verified transition                                   | Success         | Explicit completion transition        |
| Already-verified PAN loaded                           | Verified visual                                       | None            | Restored state                        |
| Email typing or valid Send OTP                        | Input/loading/OTP state                               | None            | Text entry and ordinary request       |
| Invalid email submitted                               | Inline error and field shake                          | Error           | Submit handler                        |
| Email OTP rejected                                    | OTP error and group shake                             | Error           | Verification result                   |
| Email explicitly verified                             | Verified transition                                   | Success         | Explicit completion transition        |
| Already-verified email loaded                         | Verified visual                                       | None            | Restored state                        |
| KYC WebView open, redirect, callback, or pending poll | Existing progress                                     | None            | Plumbing/passive state                |
| Active Aadhaar/KYC attempt completes                  | Verified transition                                   | Success         | Active attempt settlement             |
| User-correctable KYC rejection                        | Contextual error; shake only with exact target        | Error           | Actionable settlement                 |
| KYC provider/network failure                          | Error/retry state without shake                       | Error           | Surfaced attempt failure              |
| Additional-details MCQ changes                        | Selected state                                        | Selection       | Discrete choice                       |
| Additional-details invalid submit                     | Highlight all; focus and optionally shake first field | Error           | One failed submission                 |
| Additional-details API failure                        | Form error without shake                              | Error           | Non-field failure                     |
| Checkbox/declaration toggle                           | Checked state                                         | None            | Minor boolean control                 |
| Signature capture/upload activity                     | Camera/loading visual                                 | None            | Device/API activity                   |
| Signature missing on submit                           | Contextual error                                      | Error           | Actionable validation                 |
| Camera/upload failure                                 | Error/retry state without shake                       | Error           | Device/server failure                 |
| Bank fetch starts or succeeds                         | Fetching/accounts render                              | None            | Passive system operation              |
| Bank fetch fails visibly                              | Error/retry state without shake                       | Error           | Current attempt failed                |
| Different bank account selected                       | Selected card                                         | Selection       | Discrete account choice               |
| Selected bank tapped again                            | No change                                             | None            | No transition                         |
| Invalid manual bank form submitted                    | Inline errors; focus/shake first field                | Error           | One failed submission                 |
| Manual account accepted and flow continues            | Next step                                             | None            | No explicit completion experience     |
| Mandate WebView/deep link/redirect/pending poll       | Existing progress                                     | None            | Plumbing/passive state                |
| Active mandate attempt becomes approved               | Completion visual                                     | Success         | Active attempt settlement             |
| Active mandate attempt explicitly fails               | Failure/retry visual                                  | Error           | Active attempt settlement             |
| Restored terminal mandate state                       | Terminal visual                                       | None            | No new transition                     |
| Final investment confirmation pressed                 | Pressed/loading visual                                | Confirm         | Deliberate financial action           |
| Investment pending                                    | Pending visual                                        | None            | Processing silence                    |
| Investment completes in current attempt               | Congratulations animation                             | Success         | Significant completion                |
| Blink-coins animation within completion               | Same animation                                        | None additional | Shares completion haptic              |
| Investment fails visibly                              | Error/retry state                                     | Error           | Financial operation failure           |
| Welcome/video screen                                  | Video visual                                          | None            | Media/passive entry                   |
| Wealth-only tab changes                               | Active tab/content                                    | Selection       | True tab transition                   |
| Active tab tapped again                               | No change                                             | None            | No transition                         |
| Mixed Invest/Borrow/Rewards navigation                | Navigation                                            | None custom     | Out-of-scope boundary                 |
| Dashboard/transactions pull-to-refresh                | Native refresh visual                                 | None custom     | Routine synchronization               |
| Background refetch                                    | Updated content                                       | None            | Passive state                         |
| Explicit dashboard retry fails visibly                | Existing error/banner                                 | Error           | User-visible failed retry             |
| Routine transaction filters change                    | Updated filters                                       | None            | Routine filtering                     |
| Different redemption fund selected                    | Selected card                                         | Selection       | Discrete choice                       |
| Invalid redemption amount submitted                   | Inline error and amount shake                         | Error           | Actionable validation                 |
| Final redemption confirmation pressed                 | Pressed/loading visual                                | Confirm         | Deliberate financial action           |
| Redemption OTP rejected                               | OTP error and group shake                             | Error           | Verification result                   |
| Redemption pending                                    | Pending/status visual                                 | None            | Processing silence                    |
| Redemption fails                                      | Error/retry without shake                             | Error           | Financial operation failure           |
| Redemption completes in current attempt               | Completion visual                                     | Success         | Significant completion                |
| Cancellation screen opens                             | Confirmation content                                  | None            | Entry is not itself a warning         |
| Cancellation reason changes, if present               | Selected state                                        | Selection       | Discrete choice                       |
| Final cancellation submitted                          | Destructive pressed/loading state                     | Warning         | One restrained consequential cue      |
| Cancellation pending                                  | Loading/pending visual                                | None            | Processing silence                    |
| Cancellation completes                                | Completion visual                                     | Success         | Meaningful completion                 |
| Cancellation fails                                    | Error/retry state                                     | Error           | Visible failed action                 |
| Ordinary back, drawer close, or modal close           | Navigation/dismissal                                  | None            | Routine navigation                    |
| Consequential unsaved-progress prompt                 | Strong prompt hierarchy                               | Warning         | Only if such a prompt exists          |

## Scope protection

- Shared primitives become silent rather than using route-sensitive automatic
  haptics.
- Explicit Wealth owners opt in at call sites.
- Mixed Invest/Borrow/Rewards navigation receives no custom feedback.
- No LAMF, Borrow, Borrow entry, or Rewards business behaviour is changed.
- The existing unrelated `config/services/SecretsService.ts` worktree change is
  not part of this work.

## Verification strategy

This checkout has no configured test runner or test files. Do not add a testing
framework incidentally. Use the following evidence:

1. Static contract checks ensure `expo-haptics` is imported only by the central
   abstraction and legacy `Vibration` APIs are absent.
2. Focused searches verify that mount, success-boolean, focus, polling, loading,
   refresh, OTP typing, checkbox, Borrow/LAMF, and Rewards paths do not own
   custom haptics.
3. Run scoped Prettier and ESLint during development.
4. Run `npm run format:check`, `npm run lint`, `npm run typecheck`,
   `npm run env:check`, `npm run config:uat`, `npx expo-doctor`, a production UAT
   web export, and `git diff --check` before completion.
5. Inspect the final diff for unrelated business-logic and out-of-scope changes.
6. Exercise the matrix on physical iOS and Android devices. Simulators can
   validate navigation and visuals but cannot prove tactile quality.

Physical-device review asks whether every cue is meaningful, immediate, unique,
restrained, and native-feeling. Completion must distinguish verified code and
visual behaviour from any tactile checks that could not be physically observed.
