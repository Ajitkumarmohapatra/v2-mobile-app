# Referral attribution

How a referral code survives the journey from the referrer's share sheet to the
beneficiary's signup, and what has to be true outside this repository for it to
work.

```
Referrer  →  https://blinkmoney.in/invite?ref=CODE
                │
                ├─ app installed ──→ App Link / Universal Link ──→ app
                │
                └─ app not installed ──→ public/invite/index.html
                                          ├─ Android → Play Store (?referrer=…)
                                          └─ iOS     → App Store
                                                        ↓ install
                                                    first launch
                                                        ↓
                              Android: Play Install Referrer API → code
                              iOS:     nothing (see "iOS" below)
                                                        ↓
                              GET /referrals/referrer → validated
                                                        ↓
                              mobile-number screen → /auth/otp/request
                                                        ↓
                              /auth/otp/verify → referral is the user's
```

## The pieces

| Concern                    | Lives in                                          |
| -------------------------- | ------------------------------------------------- |
| Link + store URLs          | `lib/rewards/referral.ts`                         |
| Parsing (one parser)       | `lib/rewards/referral-source.ts`                  |
| Capture pipeline           | `lib/rewards/referral-attribution.ts`             |
| Persisted referral state   | `store/onboarding/useReferralAttributionStore.ts` |
| UTM for `POST /leads`      | `store/onboarding/useInstallAttributionStore.ts`  |
| Play Install Referrer      | `modules/install-referrer/` (local Expo module)   |
| Cold/warm link capture     | `hooks/useReferralAttribution.ts`                 |
| Automatic validation       | `hooks/signup/verify/mobile/useAutoReferral.ts`   |
| Native link declarations   | `app.json` (`intentFilters`, `associatedDomains`) |
| Web landing + `.well-known`| `public/`                                         |

Both automatic routes — install referrer and deep link — funnel through
`captureReferralFromLink` / `captureInstallReferralOnce` into one store. There
is no second place a referral code is held.

## Android

The [Play Install Referrer Library][play] is the only supported way to carry a
value across a Play install, so the invite page redirects to

```
https://play.google.com/store/apps/details?id=app.blinkmoney.in&referrer=<encoded>
```

where `<encoded>` is a percent-encoded query string containing `referralCode`.
Play returns it *decoded* on first launch through
`InstallReferrerClient.getInstallReferrer()`.

The read happens once per install, guarded by a persisted flag, a per-session
promise and a platform check. Google's guidance is explicitly to call the API
once on the first execution after install. An inconclusive read (`SERVICE_
UNAVAILABLE`, a disconnect, our own 8s timeout) is *not* recorded as an answer:
the flag stays down and a later cold start retries, up to three attempts.

Play keeps the referrer for 90 days, so a user who taps the link, installs a
week later and opens the app a week after that still attributes.

[play]: https://developer.android.com/google/play/installreferrer/library

## iOS

**Apple ships no equivalent of the Install Referrer API, and true deferred
referral attribution is not achievable with Apple's native APIs alone.** This is
a platform limitation, not an omission in this implementation.

What Apple does offer, and why none of it solves this:

| API                                    | Why it does not work here                                                              |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| [AdServices][adservices] `attributionToken` | Apple Search Ads campaigns only. Carries no developer-supplied payload.             |
| [SKAdNetwork][skan] / AdAttributionKit  | Registered ad networks, privacy-preserving postbacks. No per-user referral code.        |
| App Store campaign tokens (`pt`, `ct`)  | Visible in App Store Connect reports only. Never readable by the app.                   |
| Universal Links                         | Work perfectly — but only when the app is **already installed**.                        |
| Firebase Dynamic Links                  | Shut down August 2025.                                                                  |

So on iOS this implementation covers everything except the deferred case:

- **App already installed** → Universal Link opens the app with the full URL and
  the code is captured exactly as on Android.
- **App not installed** → the invite page sends the user to the App Store with a
  campaign token for measurement. The code does not survive the install; the
  beneficiary sees the unchanged manual "Have a referral code?" flow.

`modules/install-referrer` reports `unsupported` on iOS rather than pretending,
so nothing downstream has to special-case the platform.

### The production-grade options, in order

1. **A mobile measurement partner** — Branch, AppsFlyer or Adjust. This is what
   the rest of the industry uses and the lowest-risk path to parity. It costs an
   SDK, a native rebuild and a vendor.
2. **A first-party deferred-match endpoint.** The invite page posts
   `{code, coarse device signals, timestamp}`; the app asks the backend on first
   launch whether a recent click matches. This is what the MMPs do internally,
   keeps the data first-party, and needs backend work — a new endpoint plus a
   short-lived click table. Note that probabilistic matching sits close to App
   Store Review Guideline 5.1.2 on fingerprinting and should be scoped to
   first-party attribution only.
3. **An App Clip plus a shared keychain access group.** The only fully
   Apple-native answer: the App Clip receives the invite URL, writes the code to
   a keychain group shared with the full app, and [the data survives the App Clip
   being replaced][appclip]. It costs a second app target, an App Clip Experience
   in App Store Connect, and is not supported by Expo CNG out of the box.

What was deliberately **not** built: clipboard sniffing (iOS 16+ prompts on
every read, so it is not silent and reads as hostile), and IP fingerprinting
inside the app (fragile, and the wrong side of the guidelines without a
first-party backend behind it).

[adservices]: https://developer.apple.com/documentation/adservices
[skan]: https://developer.apple.com/documentation/storekit/skadnetwork/
[appclip]: https://developer.apple.com/documentation/appclip/sharing-data-between-your-app-clip-and-your-full-app

## What has to be published at `blinkmoney.in`

`REFERRAL_INVITE_ORIGIN` in `lib/rewards/referral.ts` and the two link
declarations in `app.json` all name `blinkmoney.in`. Three files have to be
served from that origin:

| Path                                          | Source                                     |
| --------------------------------------------- | ------------------------------------------ |
| `/invite` (and `/invite/`)                    | `public/invite/index.html`                 |
| `/.well-known/assetlinks.json`                | `public/.well-known/assetlinks.json`       |
| `/.well-known/apple-app-site-association`     | `public/.well-known/apple-app-site-association` |

`expo export --platform web` copies `public/` into `dist/` verbatim, so all
three ship with this repo's web build (Firebase Hosting and Amplify configs are
already set up to serve the association files as `application/json`).

**If `blinkmoney.in` is served from a different repository than this web
export**, copy those three files there — or point `REFERRAL_INVITE_ORIGIN` and
the `app.json` host entries at whichever origin this export is deployed to. The
links will still reach the store either way; what breaks without them is the
app-opens-directly case.

### Before this ships

- [ ] Replace `REPLACE_WITH_PLAY_APP_SIGNING_SHA256_FINGERPRINT` in
      `public/.well-known/assetlinks.json` with the **Play App Signing** SHA-256
      (Play Console → Setup → App integrity, or `eas credentials`). Until then
      Android App Link verification fails and invite links open in the browser —
      which still reaches the store, so nothing is broken, only slower.
- [ ] Confirm the three files above resolve on `https://blinkmoney.in`.
- [ ] Verify the Associated Domains entitlement is present on the iOS build
      (`applinks:blinkmoney.in`).

## Testing

**Android, deferred:**

```bash
# Simulate what Play hands back, without a store round-trip.
adb shell am broadcast -a com.android.vending.INSTALL_REFERRER \
  -n app.blinkmoney.in/com.android.installreferrer.api.InstallReferrerReceiver \
  --es "referrer" "utm_source=referral&utm_medium=invite&referralCode=ABC123"
```

The broadcast receiver is legacy; the real path is `getInstallReferrer()`, which
only returns a value for an install that actually came from a referrer-tagged
Play link. For end-to-end coverage use an internal-testing track install from
the tagged URL.

**Deep link, app installed:**

```bash
# Android
adb shell am start -W -a android.intent.action.VIEW \
  -d "https://blinkmoney.in/invite?ref=ABC123" app.blinkmoney.in
# iOS simulator
xcrun simctl openurl booted "https://blinkmoney.in/invite?ref=ABC123"
```

Then: open the mobile-number screen. The "Have a referral code?" CTA and its
input must be gone, and the social proof line must read
"<referrer> and 5Cr+ Indians already growing wealth".

**Regressions to keep an eye on:** a plain install with no referral (manual CTA
present, no extra API calls), typing a code by hand, and an already-signed-in
user opening an invite link (captured, ignored, nothing navigates).
