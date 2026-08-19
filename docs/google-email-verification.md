# Google email verification — environment setup

"Continue with Google" on the email step gets a Google ID token on the device
and posts it to `auth/email/google/verify`. Nothing about the user's session
comes from Google; the token is only proof that they control the address.

Two independent things have to line up for it to work in a build. Failures look
different depending on which one is wrong, and the distinction is the fastest
way to diagnose a report.

| Symptom                                                                      | Layer at fault                            |
| ---------------------------------------------------------------------------- | ----------------------------------------- |
| Picker never opens; "Google verification isn't set up for this app version"  | Device — no matching Android OAuth client |
| Picker opens, account chosen, then "We couldn't confirm that Google account" | Backend — audience not allowlisted        |

## 1. Device — the Android OAuth client

The Android OAuth client is matched by **package name + signing SHA-1**, in
the same Cloud project as the `webClientId` the app requests. A mismatch shows
up as `DEVELOPER_ERROR` (status 10), surfaced as `misconfigured` and logged as
`google_signin_misconfigured` with `native_code=10`.

**In practice this has not been the binding constraint here**, and it is worth
knowing why before chasing it. Measured against the live project:

| Certificate                                                  | SHA-1                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------- |
| Local debug keystore (`expo run:android`)                    | `17:8E:B6:4F:8F:06:E0:04:89:CB:79:87:A1:75:0C:D6:56:8B:F6:E3` |
| EAS release keystore — all three profiles, alias `3c139fe1…` | `40:69:4E:C0:76:7B:50:CD:57:DE:05:BC:71:D2:CB:8A:2D:B8:F7:E7` |

The `blinkmoney-prod` Firebase project holds exactly **one** Android app,
`app.blinkmoney.in` (`1:671790023144:android:5bc9cb3a82223b6742a45d`), and the
EAS release fingerprint is already registered on it, SHA-1 and SHA-256 both.
There is **no Firebase Android app for `com.mridulmathur.blinkmoney`** — only a
hand-made Cloud OAuth client, "Google Auth UAT Android", carrying a third
fingerprint (`5E:8F:16:06:…`) that neither keystore above produces.

So a `uat` debug build runs as `com.mridulmathur.blinkmoney` signed with a key
that matches no client at all, and Google issues it an ID token anyway. Take
that as the calibration: an exact package + SHA-1 client is not what gates this
flow, and a build failing here is unlikely to be fixed by registering
fingerprints. Reach for `native_code=10` in the logs as the evidence before
concluding otherwise.

Two tools exist for when that evidence does show up:

```sh
npm run android:signing -- --eas <sha1>        # what is registered vs. what signs
npm run android:sha:register -- --sha <sha1>   # register a missing one
```

`android:sha:register` adds a fingerprint to every Android app in the Firebase
project, which is what creates the matching Cloud OAuth client. Additive only —
existing fingerprints are skipped, none are removed — and `--dry-run` shows the
plan first. Google takes five minutes to a few hours to apply a new client.

The case that would genuinely need it is a store release: Play re-signs every
upload, so an install from Play presents the Play App Signing certificate,
which no client currently covers. Its SHA-1 is in Play Console → Test and
release → App integrity.

Read the EAS keystore fingerprint with:

```sh
eas credentials --platform android      # Keystore → shows SHA-1 / SHA-256
```

Then add it in Google Cloud Console → _APIs & Services_ → _Credentials_ →
_Create credentials_ → _OAuth client ID_ → _Android_, in project
`blinkmoney-prod`. No app rebuild is needed — the client is matched at
sign-in time.

Registering the app in a _different_ Firebase project (say `blinkmoney-uat`)
creates the Android client in that project instead, which is exactly the
cross-project mismatch that produces status 10. `google-services.uat.json` is
used for Firebase services; it is not what Google Sign-In matches against.

## 2. Backend — the audience

core-server validates the ID token's `aud` against a single configured client:

- **Android** — `aud` is the `webClientId` (`GOOGLE_AUTH_WEB_CLIENT_ID`)
- **iOS** — `aud` is the iOS client (`GOOGLE_AUTH_IOS_CLIENT_ID`)

There is one shared iOS client, accepted everywhere, so iOS is unaffected by
the channel a build was cut from. Android is not: there is a uat web client and
a prod web client, and the backend accepts exactly one of them.

Because `uat` builds point at `https://prod.blinkmoney.in` — the production
backend — the audience is derived from **the API URL the build talks to**, not
from `APP_ENV`. See `googleWebClientIdForApiUrl` in
`config/services/SecretsService.ts`. Keying it off the channel name is what
made Google verification fail for every internal Android tester: a uat-audience
token sent to a backend that only allowlists the prod client.

If a real UAT backend is ever stood up, add its host to
`GOOGLE_WEB_CLIENT_ID_BY_API_URL` alongside the client it allowlists. Until
it is listed there, an `api_url_override` pointing at it leaves the audience on
the build's own value — an unknown backend is not evidence for either client,
and guessing would break a working build. Remote Config
`GOOGLE_WEB_CLIENT_ID` names the client for an unlisted backend without a
rebuild.

## App Check on the iOS client

The iOS OAuth client has Firebase App Check **enforced** ("Google Identity for
iOS" → protect this client with App Check). iOS gets no explicit provider in
`security/app-check.ts`, so it falls back to App Attest / DeviceCheck, which
does not work on the simulator and needs the bundle registered in Firebase.
Neither Android client carries this enforcement, so it is an iOS-only concern —
but it is the first thing to check if iOS Google verification fails while
Android is fine.

## Overrides, in precedence order

1. Remote Config `GOOGLE_WEB_CLIENT_ID` / `GOOGLE_IOS_CLIENT_ID` — Android on
   any channel, iOS on prod only (a uat iOS build reads prod's Remote Config,
   so its values cannot be trusted there)
2. EAS environment variables `GOOGLE_WEB_CLIENT_ID` / `GOOGLE_IOS_CLIENT_ID`,
   baked in at build time
3. The value derived from the effective API URL

Layer 1 is the no-rebuild escape hatch: publish `GOOGLE_WEB_CLIENT_ID` in the
Firebase project the channel resolves to (uat Android → `blinkmoney-uat`) and
running installs pick it up on next fetch.

## Why `expo run:android` works and an EAS build does not

`npm run android` produces a **debug** build; `npm run build:android:uat:local`
produces a **release** build of the same commit. Three things differ, and all
three can break Google verification on their own.

### Signing key

Debug builds are signed with `~/.android/debug.keystore`; every EAS build —
`--local` included, since EAS fetches the project's credentials either way — is
signed with the release keystore. Google matches on package + SHA-1, so the
release fingerprint needs its own Android OAuth client. Without it the picker
never opens: `DEVELOPER_ERROR`, logged as `native_code=10`.

```sh
npm run android:signing        # fingerprints of built APKs + local debug key
eas credentials --platform android   # the release keystore EAS signs with
```

### Cleartext HTTP

`usesCleartextTraffic: false` in `app.json` lands on the main manifest, so
release builds block plain `http://` entirely. React Native's debug manifest
re-enables cleartext, which is why a debug build reaches
`http://localhost:8080` and a uat EAS build of the same code cannot — the
request fails before Google is involved. `app.config.ts` now re-enables
cleartext for dev and uat; prod stays locked and `npm run env:check` asserts
the baseline.

Pointing a build at a host on your machine still needs the port forwarded to
the device, for release and debug alike:

```sh
adb reverse tcp:8080 tcp:8080
```

### `.env.local` is not in the build

`.easignore` excludes `.env` and `.env.*`, so anything you set there is absent
from an EAS build — local or cloud. `APP_ENV` survives because
`scripts/eas-profile-command.cjs` and the `env` block in `eas.json` both set it,
but `API_URL`, `GOOGLE_WEB_CLIENT_ID` and friends do not. For an EAS build,
set them as EAS environment variables on the profile's `environment`
(`preview` for uat) instead.

## Diagnosing from logs

Both failure paths log an `audience=` tag — the last 8 characters of the OAuth
client's numeric prefix, enough to tell which client was presented:

| Tag        | Client            |
| ---------- | ----------------- |
| `qs3rjjhf` | uat web client    |
| `9jpl1bnm` | prod web client   |
| `5a7do845` | shared iOS client |

An Android failure carrying the uat tag against `prod.blinkmoney.in` is an
audience mismatch, not a device problem.
