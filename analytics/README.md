# analytics

Single entry point for **all** event tracking. Feature code calls
`analytics/analytics.ts` — never a vendor SDK directly.

- `analytics.ts` — the facade. Fans `logEvent` / `logScreenView` /
  `setAnalyticsUserId` out to every registered provider, after cleaning params
  and adding base params (platform, app version) + dedupe.
- `events.ts` — `ANALYTICS_EVENT_NAMES` registry. Use these constants.
- `dedupe.ts` — drops duplicate events fired within a short window.
- `types.ts` — `AnalyticsProvider` interface.
- `tools/<vendor>/` — one provider per integration:
  - `firebase/` — Firebase Analytics
  - `posthog/` — PostHog (uses the client in `lib/posthog`)

**Add a provider:** create `tools/<vendor>/<vendor>.analytics.ts` exporting an
`AnalyticsProvider`, then add it to the `providers` array in `analytics.ts`.

Note: the SDK *clients* are initialized in `config/`/`lib/`; this folder only
routes events to them.
