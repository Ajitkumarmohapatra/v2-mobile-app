# config

Environment identity + the configuration/secret services + Firebase bootstrap.

- `env.ts` — environment **identity only**: `getAppEnv()` (from `APP_ENV`),
  `getAppVersion()`, `isWeb`/`isNative`. No business values here.
- `services/SecretsService.ts` — build-time client secrets (EAS → `Constants.extra`),
  cached, per-env defaults. See `services/README.md`.
- `services/ConfigService.ts` — dynamic, zero-rebuild operational config via
  Firebase Remote Config with a real-time listener, cache, and fallback chain.
- `firebase/bootstrap.ts` — `initFirebaseRuntime()` (App Check, perf, analytics).
- `firebase/web.ts` — Firebase JS SDK init for the web target (reads `firebaseWeb`
  from SecretsService).

**Where does a value go?** Needed before Remote Config / baked into the binary /
crypto material → SecretsService. Public + operational + may change mid-flight →
ConfigService. Secrets never go in Remote Config.

Native Firebase credential files live in `credentials/firebase/`, not here.
