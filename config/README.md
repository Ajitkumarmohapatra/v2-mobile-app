# config

Environment + native SDK bootstrap.

- `env.ts` — typed runtime config keyed by `APP_ENV` (dev/uat/prod):
  `apiBaseUrl`, `allowScreenCapture`, `enforceJailbreakBlock`, `sslPins`,
  PostHog keys. **Read config from here, never `process.env` directly.**
- `remote-config.ts` — Firebase Remote Config defaults + typed getters.
- `firebase/bootstrap.ts` — `initFirebaseRuntime()` (perf + remote config).
- `firebase/web.ts` — Firebase JS SDK config for the web target only.

Native Firebase credential files live in `credentials/firebase/`, not here.
