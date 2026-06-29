# config/services

Runtime configuration split into two services. Nothing else should read raw
credentials/flags — go through these.

## SecretsService.ts — build-time, client-scoped secrets

Mobile clients can't hold cloud-vault IAM creds, and true server secrets (DB
URIs, private keys, lender creds) must never reach the device. With no backend
secrets endpoint, the only secure channel is **build-time injection via EAS
Environment Variables**, surfaced through `Constants.expoConfig.extra.secrets` —
never `process.env` at runtime.

- Values: `apiUrl`, `payloadEncKey` (RSA *public* key), `sslPins`, `firebaseWeb`,
  `posthogProjectKey`/`posthogUrl`, CleverTap creds. All are public or
  native-SDK build creds, and all are needed at/near boot — before Remote Config
  is available.
- API: `await SecretsService.load()` once at bootstrap; `SecretsService.get(key)`.
- Resolves synchronously from build-injected `extra.secrets` merged over
  hardcoded per-env defaults. Frozen in-memory cache. Never throws, never
  networks. `load()` is async-shaped to leave a seam for a future backend fetch.
- Override at build: set EAS env vars (`API_URL`, `PAYLOAD_ENC_KEY`,
  `POSTHOG_KEY`, `CLEVERTAP_ACCOUNT_ID`, `CLEVERTAP_TOKEN`, …); `app.config.ts`
  reads them (build tooling) into `extra.secrets`.

## ConfigService.ts — dynamic, zero-rebuild operational config

Firebase Remote Config (modular). Non-sensitive, operational values that may
change mid-flight without a rebuild. **Never put secrets here.**

- Keys (`CONFIG_KEYS`): feature flags (`allow_screen_capture`,
  `enforce_jailbreak_block`, `posthog_enabled`, `clevertap_enabled`), public IDs,
  `api_url_override`, plus `min_version_required` / `force_update` /
  `maintenance_mode` / `firebase_push_enabled`.
- `init()` (from `useAppBootstrap`, after Firebase): set defaults, fetch+activate,
  then register a real-time `onConfigUpdate` listener that activates + refreshes
  the cache live.
- Getters `getBool/getString/getNumber` read an in-memory cache with a
  non-throwing fallback chain: **cache → last-known-good (MMKV) → per-env
  default**. A failed fetch keeps serving the last good values.
- `subscribe(fn)` to react to live changes (e.g. re-apply screen-capture policy).

## Boot order (chicken-and-egg)

`SecretsService.load()` → `initFirebaseRuntime()` (uses `firebaseWeb`) →
`ConfigService.init()` → security / analytics / notifications / CleverTap read
live config. Firebase must come up before Remote Config; SSL pins + Firebase web
config must exist before the first network call — hence they're secrets, not
config.
