# v2-mobile-app Boilerplate — Design

**Date:** 2026-06-29
**Status:** Approved (design phase)
**Author:** mridul.mathur@blinkmoney.in

## Goal

Create a clean, base-level boilerplate for the BlinkMoney mobile app in `v2-mobile-app`.
It is **not** a copy of the existing `mobile-app` (main branch) — it is a fresh Expo scaffold
that carries over only the base integrations and folder architecture, with every integration
**fully wired and bootable**, but **no feature/screen UI**.

Folders represent the architecture; each folder gets a `README.md` explaining its purpose and
conventions. Integration folders additionally contain real, working init/wiring code.

## Decisions (locked)

| Decision | Choice |
|---|---|
| Integration depth | Fully wired + bootable (compiles, boots, no feature UI) |
| Integrations carried | Firebase suite + PostHog only |
| Dropped integrations | CleverTap, Meta/FB SDK, install-attribution |
| Dropped domain/feature code | wealth, lamf, mf-portfolio, UPI intent bridge, location-context, quick-actions, video |
| Project creation | Fresh `create-expo-app` (latest stable Expo + Expo Router + TS), demo UI stripped |
| App identity | Reuse existing identifiers so new builds map to existing store listings |

## App identity (reused — DO NOT regenerate)

New builds must map to the same Play Store / App Store listings and the same OTA channel.

| Field | Value |
|---|---|
| App name | `BlinkMoney` |
| slug | `mobile-app` |
| owner | `blinkmoney` |
| scheme | `blinkmoney` |
| iOS bundleIdentifier | `app.blinkmoney.in` |
| Android package | `app.blinkmoney.in` |
| EAS projectId | `4013496b-4867-4f40-bff0-95d72bd002e7` |
| OTA updates URL | `https://u.expo.dev/4013496b-4867-4f40-bff0-95d72bd002e7` |
| runtimeVersion policy | `appVersion` |
| iOS ASC appId | `6784565367` |
| iOS appleTeamId | `Y9CVT23V8H` |
| iOS appleId | `varun.bhandia@blinkmoney.in` |

Version/build numbers reset cleanly but must be `>=` current store values
(current: version `1.7.0`, iOS build `110`, Android versionCode `110`) so store accepts the upload.

## Carried integrations (must be fully wired)

- **Firebase suite** — analytics, crashlytics, messaging, app-check, perf, remote-config (`@react-native-firebase/*`)
- **PostHog** — `posthog-react-native` (analytics + feature flags)
- **API layer** — Axios client + TanStack Query
- **State** — Zustand + MMKV (native/web storage split)
- **Notifications** — FCM + `expo-notifications`
- **Styling** — NativeWind / TailwindCSS
- **Security base** — app-check + SSL public-key pinning + jailbreak detection + privacy shield
- **EAS** — dev / uat / prod build profiles

All dependency versions pinned to latest stable compatible with the scaffolded Expo SDK.
No deprecated modules. `react-native-modal` (currently an RC in the old app) is **not** carried
since no UI is built; revisit when UI work begins.

## Folder architecture

```
v2-mobile-app/
├── app/                          # expo-router routes — NO feature UI
│   ├── _layout.tsx               # root: providers + integration boot wiring
│   ├── index.tsx                 # minimal placeholder route
│   └── global.css                # nativewind entry
│
├── api/                          # data layer
│   ├── client.ts                 # axios instance + interceptors
│   ├── client-runtime-headers.ts # per-request runtime headers
│   ├── errors.ts                 # API error normalization
│   ├── queries/   (README)       # TanStack Query hooks, per domain
│   ├── services/  (README)       # REST service functions, per domain
│   └── types/     (README)       # request/response types
│
├── analytics/                    # ALL event analytics; common entry at base
│   ├── analytics.ts              # facade: fan-out to providers (COMMON ENTRY)
│   ├── events.ts                 # event-name taxonomy
│   ├── dedupe.ts                 # dedupe guard
│   ├── types.ts                  # AnalyticsProvider / event types
│   └── tools/
│       ├── firebase/firebase.analytics.ts
│       └── posthog/posthog.analytics.ts
│
├── security/                     # ALL security modules
│   ├── security.ts               # metro resolver stub → initializeSecurity
│   ├── security.native.ts        # native security init
│   ├── security.web.ts           # web no-op security init
│   ├── ssl-pinning.ts            # react-native-ssl-public-key-pinning
│   ├── jailbreak.ts              # jail-monkey root/jailbreak detection
│   ├── app-check.ts              # firebase app-check
│   └── privacy-shield.ts         # expo-screen-capture protection
│
├── deployment/                   # ALL deploy modules (NOT baked into binary)
│   ├── firebase/                 # firebase.json, .firebaserc (hosting/dataconnect)
│   ├── amplify/                  # amplify.yml, customHttp.yml (web export host)
│   └── README.md                 # non-root paths + commands
│
├── credentials/                  # native integration credentials (build-time)
│   └── firebase/                 # google-services.{dev,uat,prod}.json + GoogleService-Info.*.plist (+README)
│
├── config/
│   ├── env.ts                    # typed env / runtime config (APP_ENV dev/uat/prod)
│   ├── remote-config.ts          # firebase remote-config wrapper
│   └── firebase/
│       ├── bootstrap.ts          # initFirebaseRuntime
│       └── web.ts                # firebase web SDK config
│
├── lib/                          # non-analytics, non-security utilities + SDK clients
│   ├── posthog.ts                # PostHog client instance + provider
│   ├── crash.ts                  # crashlytics wrappers
│   ├── query-client.ts           # TanStack QueryClient
│   ├── notifications/            # FCM + expo-notifications init
│   ├── theme-tokens.ts           # theme tokens / hooks
│   ├── cn.ts                     # className merge helper
│   ├── logging.ts                # logger
│   ├── errors.ts                 # error helpers
│   ├── helpers.ts                # misc helpers
│   ├── validators.ts             # zod validators
│   └── network.ts                # netinfo/connectivity
│
├── store/                        # zustand stores + MMKV storage
│   ├── storage.ts                # resolver stub
│   ├── storage.native.ts         # MMKV
│   ├── storage.web.ts            # web storage
│   ├── useAuthStore.ts
│   ├── useThemeStore.ts
│   └── README.md
│
├── hooks/
│   ├── useAppBootstrap.ts        # orchestrates boot (firebase, analytics, notifications, security)
│   ├── usePrivacyShield.ts
│   └── useAppUpdateGate.ts       # expo-in-app-updates gate
│
├── components/    (README only)  # NO UI built
├── plugins/       withNonModularHeaders.js
├── scripts/       eas-profile-command.cjs, check-env-config.cjs, start-expo.cjs
├── assets/        icon/splash placeholders
│
├── app.config.ts   # identity preserved; minimal plugin set (Firebase + core expo plugins)
├── app.json        # static identity mirror
├── eas.json        # dev/uat/prod profiles (root — EAS requires)
├── package.json
├── tsconfig.json   # @/* path alias
├── babel.config.js
├── metro.config.js # nativewind + platform resolver
├── tailwind.config.js
├── eslint.config.js
├── .prettierrc / .prettierignore
└── README.md
```

### Categorization rationale

- **`analytics/` vs `lib/posthog.ts` + `config/firebase/`:** the SDK *client init* lives in
  `config/`/`lib/`; `analytics/` is only the event-tracking **facade** that consumes those clients
  and fans events out to per-provider modules. Mirrors current app — no duplication.
- **`credentials/firebase/` vs `deployment/firebase/`:** credentials are native config baked into
  the *binary* at build time (consumed by EAS / Firebase config plugin); deployment specs ship web
  assets to a *server* (consumed by `firebase deploy`). Renamed root `firebase/` → `credentials/`
  to kill the name collision.
- **`security/`:** consolidates SSL pinning, jailbreak, app-check, privacy shield — previously
  scattered across `config/security.*.ts` + `config/firebase/app-check.ts` + `hooks`.

## Boot flow (`app/_layout.tsx`)

Provider nesting + bootstrap, minimal (no drawers, auth-gates, or feature hooks):

```
SafeAreaProvider
└─ QueryClientProvider (lib/query-client)
   └─ PostHogProvider (lib/posthog)
      └─ <Stack/>   ← single placeholder route
```

`useAppBootstrap()` (hooks) runs on mount:
1. `initFirebaseRuntime()` — config/firebase/bootstrap
2. `initializeSecurity()` — security (app-check, ssl pinning, jailbreak)
3. analytics init + user-id wiring — analytics/analytics
4. crashlytics user wiring — lib/crash
5. notifications init — lib/notifications
6. privacy shield — hooks/usePrivacyShield
7. app-update gate — hooks/useAppUpdateGate

App boots to a placeholder `index.tsx`. No real screens.

## Deployment path caveat

`amplify.yml` and `firebase.json` normally live at repo root for tooling auto-discovery.
Under `deployment/`:
- **Firebase:** run `firebase deploy --config deployment/firebase/firebase.json`.
- **Amplify:** set build-spec path to `deployment/amplify/amplify.yml` in the Amplify console.
- **EAS:** `eas.json` stays at repo root (EAS requires it).

Documented in `deployment/README.md`.

## Out of scope

- Any feature/screen UI, navigation flows, or domain logic (wealth, lamf, mf-portfolio, kyc, transfer, signup, etc.)
- CleverTap, Meta/FB SDK, install-attribution, location-context, UPI intent bridge, quick-actions, video
- `react-native-modal` and other UI-only deps

## Success criteria

1. `npx expo` / dev client boots to the placeholder route on iOS + Android.
2. Every carried integration has working init code reachable from `useAppBootstrap`.
3. App identity matches the table above (verifiable in `app.config.ts` / `eas.json`).
4. No deprecated modules; `expo-doctor` / `expo install --check` clean.
5. Every folder has a `README.md`; integration folders also have functional code.
