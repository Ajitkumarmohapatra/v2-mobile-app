# lib

Cross-cutting utilities and SDK **client** instances. (Event-tracking lives in
`analytics/`; security lives in `security/`.)

- `posthog.ts` — PostHog client instance (provider mounted in `_layout`).
- `crash.ts` — Crashlytics wrappers (`recordCrashError`, `setCrashUserId`).
- `query-client.ts` — shared TanStack `QueryClient`.
- `notifications/` — FCM + `expo-notifications`: foreground handler, channel
  setup, permission + token registration, background handler (installed from
  `index.js`).
- `theme-tokens.ts` — brand color tokens + `useThemeColors()`.
- `cn.ts` — Tailwind class merge helper.
- `logging.ts` — logging facade. `errors.ts` — error helpers.
- `helpers.ts` — small utilities. `validators.ts` — shared zod schemas.
- `network.ts` — connectivity (netinfo).
