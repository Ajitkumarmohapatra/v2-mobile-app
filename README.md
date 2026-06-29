# BlinkMoney Mobile App (v2)

Base boilerplate for the BlinkMoney mobile app. Fresh Expo Router project with
every base integration wired and bootable — **no feature UI**. Build screens on
top of this foundation.

> Reuses the existing app identity (`app.blinkmoney.in`, EAS project
> `4013496b-…`), so a build from this repo ships as a new version of the
> existing Play Store / App Store listings — no new store app needed.

## Stack

- Expo SDK 55 · React Native 0.83 · React 19 · Expo Router (typed routes)
- TypeScript · NativeWind / Tailwind
- Firebase (analytics, crashlytics, messaging, app-check, perf, remote-config)
- PostHog (analytics + feature flags)
- TanStack Query + Axios · Zustand + MMKV
- EAS build/update (dev / uat / prod)

## Architecture

| Folder                  | Responsibility                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `app/`                  | Expo Router routes. `_layout.tsx` boots integrations + providers.                      |
| `api/`                  | Axios client + interceptors; `services/` `queries/` `types/` per domain.               |
| `analytics/`            | Event-tracking facade → per-vendor providers (`tools/`). Common entry: `analytics.ts`. |
| `security/`             | SSL pinning, jailbreak, App Check, privacy shield (`initializeSecurity`).              |
| `config/`               | Env identity + `services/` (SecretsService build-time, ConfigService remote) + Firebase bootstrap. |
| `lib/`                  | SDK clients (posthog, crash, query-client), notifications, utils.                      |
| `store/`                | Zustand stores + MMKV/localStorage persistence.                                        |
| `hooks/`                | `useAppBootstrap`, `usePrivacyShield`, `useAppUpdateGate`.                             |
| `components/`           | UI components (none shipped — add per design system).                                  |
| `credentials/firebase/` | Native Firebase config files (git-ignored).                                            |
| `deployment/`           | Web hosting: Firebase + Amplify configs.                                               |
| `plugins/`              | Local Expo config plugins.                                                             |
| `scripts/`              | EAS profile wrapper + env check.                                                       |

Boot order (`useAppBootstrap`): Secrets → Firebase → Config → security → analytics → notifications.

Config & secrets: build-time client secrets (EAS env → `Constants.extra`) via
`config/services/SecretsService`; dynamic zero-rebuild flags/URLs via
`config/services/ConfigService` (Firebase Remote Config, real-time + fallback).
`.env` holds only `APP_ENV`/`NODE_ENV`.

## Getting started

```bash
npm install
# add real Firebase configs under credentials/firebase/ (see its README)
npx expo prebuild         # generate native projects
npm run ios               # or: npm run android
```

Web/dev without native build:

```bash
npm run web
```

## Environments

`APP_ENV` (`dev` | `uat` | `prod`) drives `config/env.ts` and the Firebase
credential file. Build per channel:

```bash
npm run build:android:uat
npm run build:ios:prod
npm run update:prod        # OTA update
npm run env:check          # validate identity before building
```

## Deployment (web)

See [`deployment/README.md`](deployment/README.md) — Firebase Hosting and AWS
Amplify, both serving the `dist/` web export.

## Notes

- No deprecated modules; pinned to the SDK-55 stack proven against these native
  integrations.
- Dropped from the previous app: CleverTap, Meta/FB SDK, install-attribution,
  and all feature/domain code — this is a base only.
- Design + plan docs live in `docs/superpowers/`.
