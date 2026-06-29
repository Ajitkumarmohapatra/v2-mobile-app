# v2-mobile-app Boilerplate Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Scaffold a fresh, bootable Expo Router boilerplate in `v2-mobile-app` with Firebase + PostHog + API/state/security integrations fully wired, reusing existing app identity, no feature UI.

**Architecture:** Fresh `create-expo-app` (latest stable, Expo Router + TS). Demo UI stripped. Integration layers ported/rewritten clean from `mobile-app-BM`, reorganized into `analytics/`, `security/`, `deployment/`, `credentials/`. Boot orchestrated by `useAppBootstrap` from `app/_layout.tsx`. No screens.

**Tech Stack:** Expo SDK (latest stable), React Native, expo-router, TypeScript, NativeWind/Tailwind, @react-native-firebase/*, posthog-react-native, @tanstack/react-query, axios, zustand, react-native-mmkv, react-native-ssl-public-key-pinning, jail-monkey, expo-screen-capture, expo-notifications, EAS.

Verification is `tsc --noEmit`, `expo-doctor`, and dev-client boot — not unit tests (pure scaffold).

Source reference repo: `/Users/mridulmathur/Downloads/BlinkMoney/GitHub/mobile-app-BM` (read-only; port patterns, do not copy feature code).

---

## Task 1: Scaffold base app, preserve repo metadata

**Files:** whole tree (new); preserve existing `.git/`, `.gitignore`, `docs/`.

- [ ] Scaffold latest template into temp: `npx create-expo-app@latest /tmp/v2scaffold --template expo-template-default --no-install`
- [ ] Copy scaffold into `v2-mobile-app/` WITHOUT clobbering `.git`, `.gitignore`, `docs/` (rsync `--ignore-existing` for those, or copy then restore).
- [ ] Remove demo UI: delete `app/(tabs)/`, demo components, `components/` demo files, `hooks/` demo files, `constants/`, `scripts/reset-project.js`.
- [ ] Replace `app/` with: `app/_layout.tsx` (placeholder Stack), `app/index.tsx` (placeholder `<View><Text>BlinkMoney</Text></View>`), `app/global.css`.
- [ ] Verify: `npx expo install --check` then `npx tsc --noEmit` (expect clean on empty scaffold).
- [ ] Commit: `chore: scaffold fresh expo-router base`

## Task 2: App identity (app.config.ts / app.json / eas.json)

**Files:** Create `app.json`, `app.config.ts`, `eas.json`.

- [ ] `app.json` / `app.config.ts` set: name `BlinkMoney`, slug `mobile-app`, owner `blinkmoney`, scheme `blinkmoney`, ios.bundleIdentifier `app.blinkmoney.in`, android.package `app.blinkmoney.in`, version `1.7.0`, ios.buildNumber `110`, android.versionCode `110`, `extra.eas.projectId = 4013496b-4867-4f40-bff0-95d72bd002e7`, `updates.url = https://u.expo.dev/4013496b-4867-4f40-bff0-95d72bd002e7`, `runtimeVersion.policy = appVersion`, experiments.typedRoutes true.
- [ ] Plugins (minimal): `expo-router`, `expo-secure-store`, `expo-notifications`, `expo-build-properties`, `expo-web-browser`, `@react-native-firebase/app`, `/app-check`, `/crashlytics`, `/messaging`, `/perf`, `./plugins/withNonModularHeaders`. Point firebase config plugin at `credentials/firebase/google-services.<env>.json` + plist.
- [ ] `eas.json`: cli `appVersionSource: remote`, profiles dev/uat/prod (channels dev/uat/prod, env APP_ENV), submit.production.ios `ascAppId 6784565367`, `appleTeamId Y9CVT23V8H`, `appleId varun.bhandia@blinkmoney.in`.
- [ ] Verify: `npx expo config --type public` resolves without error; bundleId/package/projectId correct in output.
- [ ] Commit: `chore: pin app identity for existing store listings`

## Task 3: Toolchain config (tsconfig paths, babel, metro, nativewind, tailwind, eslint, prettier)

**Files:** `tsconfig.json`, `babel.config.js`, `metro.config.js`, `tailwind.config.js`, `nativewind-env.d.ts`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `global.css`.

- [ ] `tsconfig.json`: extend `expo/tsconfig.base`, `compilerOptions.paths { "@/*": ["./*"] }`, strict true.
- [ ] Install styling: `npx expo install nativewind tailwindcss react-native-reanimated react-native-worklets react-native-safe-area-context react-native-screens react-native-gesture-handler`.
- [ ] `babel.config.js`: presets `babel-preset-expo` with `jsxImportSource: nativewind`, plugin `nativewind/babel`, reanimated/worklets plugin last.
- [ ] `metro.config.js`: wrap with `withNativeWind(config, { input: './app/global.css' })`.
- [ ] `tailwind.config.js`: content globs `./app/**/*`, `./components/**/*`; preset `nativewind/preset`.
- [ ] `global.css`: tailwind base/components/utilities.
- [ ] eslint (`eslint-config-expo` + prettier), `.prettierrc` (port from source), `prettier-plugin-organize-imports`, `prettier-plugin-tailwindcss`.
- [ ] Verify: `npx tsc --noEmit` clean; `npx expo lint` runs.
- [ ] Commit: `chore: toolchain — nativewind, tailwind, ts paths, lint/format`

## Task 4: Install integration dependencies

**Files:** `package.json`.

- [ ] Firebase: `npx expo install @react-native-firebase/app @react-native-firebase/analytics @react-native-firebase/app-check @react-native-firebase/crashlytics @react-native-firebase/messaging @react-native-firebase/perf @react-native-firebase/remote-config`.
- [ ] Analytics/state/api: `npx expo install posthog-react-native @tanstack/react-query axios zustand react-native-mmkv @react-native-async-storage/async-storage @react-native-community/netinfo zod`.
- [ ] Security/native: `npx expo install react-native-ssl-public-key-pinning jail-monkey expo-screen-capture expo-secure-store react-native-get-random-values`.
- [ ] App lifecycle: `npx expo install expo-notifications expo-constants expo-linking expo-updates expo-in-app-updates expo-build-properties expo-dev-client`.
- [ ] Utils: `npm i clsx tailwind-merge date-fns`.
- [ ] Verify: `npx expo install --check` (no version mismatches), `npx expo-doctor` (no deprecated/unmet).
- [ ] Commit: `chore: add Firebase + PostHog + base integration deps`

## Task 5: config/ — env + firebase bootstrap + remote-config

**Files:** Create `config/env.ts`, `config/remote-config.ts`, `config/firebase/bootstrap.ts`, `config/firebase/web.ts`, `config/README.md`.

- [ ] `config/env.ts`: typed runtime config reading `APP_ENV` (dev|uat|prod) via `expo-constants` extra; export `getRuntimeConfig()` returning `{ apiBaseUrl, appEnv, allowScreenCapture, ... }`. Port shape from source `config/env.ts`.
- [ ] `config/firebase/bootstrap.ts`: export `initFirebaseRuntime()` — initialize firebase app (auto from native config), wire perf/remote-config defaults. Idempotent.
- [ ] `config/firebase/web.ts`: firebase JS SDK config object guarded for web only.
- [ ] `config/remote-config.ts`: wrapper exposing `fetchRemoteConfig()`, typed getters with defaults.
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: config layer — env + firebase bootstrap + remote-config`

## Task 6: security/ — consolidated security modules

**Files:** Create `security/security.ts`, `security/security.native.ts`, `security/security.web.ts`, `security/ssl-pinning.ts`, `security/jailbreak.ts`, `security/app-check.ts`, `security/privacy-shield.ts`, `security/README.md`.

- [ ] `security/security.ts`: resolver stub `export { initializeSecurity } from './security.native'`.
- [ ] `security.native.ts`: `initializeSecurity()` → calls `initSslPinning()`, `initAppCheck()`, runs `detectJailbreak()`; logs/blocks per policy.
- [ ] `security.web.ts`: `initializeSecurity()` no-op (resolves immediately).
- [ ] `ssl-pinning.ts`: configure `react-native-ssl-public-key-pinning` with host→pin map from `getRuntimeConfig()`.
- [ ] `jailbreak.ts`: `detectJailbreak()` via `jail-monkey` (isJailBroken, hookDetected); returns risk flags.
- [ ] `app-check.ts`: `initAppCheck()` via `@react-native-firebase/app-check` (Play Integrity / DeviceCheck providers).
- [ ] `privacy-shield.ts`: thin wrapper over `expo-screen-capture` (`enableShield()/disableShield()`), consumed by `hooks/usePrivacyShield`.
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: security layer — ssl pinning, jailbreak, app-check, privacy shield`

## Task 7: analytics/ — facade + firebase/posthog providers

**Files:** Create `analytics/analytics.ts`, `analytics/events.ts`, `analytics/dedupe.ts`, `analytics/types.ts`, `analytics/tools/firebase/firebase.analytics.ts`, `analytics/tools/posthog/posthog.analytics.ts`, `analytics/README.md`.

- [ ] `analytics/types.ts`: `AnalyticsProvider` interface (`init`, `track`, `identify`, `reset`, `screen`), `AnalyticsEvent`, `AnalyticsParams`, `CleanParams`.
- [ ] `analytics/events.ts`: `ANALYTICS_EVENT_NAMES` const map (port subset; keep app_open, screen_view, login, signup_* generic events only).
- [ ] `analytics/dedupe.ts`: dedupe guard (port `lib/analytics-dedupe.ts`).
- [ ] `tools/firebase/firebase.analytics.ts`: `firebaseProvider: AnalyticsProvider` over `@react-native-firebase/analytics`.
- [ ] `tools/posthog/posthog.analytics.ts`: `posthogProvider: AnalyticsProvider` over the `lib/posthog` client.
- [ ] `analytics/analytics.ts`: facade — `providers = [firebaseProvider, posthogProvider]`, `cleanParams`, `withBaseParams` (platform, app_version), exports `initAnalytics`, `logEvent`, `logScreenView`, `setAnalyticsUserId`, `resetAnalytics`. (Port structure from source, drop meta/clevertap/location.)
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: analytics facade — firebase + posthog providers, common entry`

## Task 8: lib/ — SDK clients + utilities

**Files:** Create `lib/posthog.ts`, `lib/crash.ts`, `lib/query-client.ts`, `lib/cn.ts`, `lib/theme-tokens.ts`, `lib/logging.ts`, `lib/errors.ts`, `lib/helpers.ts`, `lib/validators.ts`, `lib/network.ts`, `lib/notifications/{index.ts,types.ts,constants.ts}`, `lib/README.md`.

- [ ] `lib/posthog.ts`: create PostHog client (key/host from env), export `posthog` + `PostHogProvider` re-export.
- [ ] `lib/crash.ts`: crashlytics wrappers `recordCrashError`, `setCrashUserId`, `logCrashBreadcrumb`.
- [ ] `lib/query-client.ts`: `queryClient = new QueryClient({ defaultOptions… })`.
- [ ] `lib/cn.ts`: `cn(...)` via clsx + tailwind-merge (port).
- [ ] `lib/theme-tokens.ts`: theme token map + `useThemeColors()` (port, no UI).
- [ ] `lib/logging.ts`, `lib/errors.ts`, `lib/helpers.ts`, `lib/validators.ts` (zod), `lib/network.ts` (netinfo) — port lean.
- [ ] `lib/notifications/`: `init()` (request perms, register FCM token, set handlers), `types.ts`, `constants.ts`. Port from source `lib/notifications` minus routing-to-feature-screens.
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: lib — posthog client, crash, query-client, notifications, utils`

## Task 9: store/ — zustand + MMKV

**Files:** Create `store/storage.ts`, `store/storage.native.ts`, `store/storage.web.ts`, `store/useAuthStore.ts`, `store/useThemeStore.ts`, `store/README.md`.

- [ ] `storage.native.ts`: MMKV-backed `StateStorage` adapter; `storage.web.ts`: localStorage adapter; `storage.ts`: resolver stub re-export.
- [ ] `useAuthStore.ts`: zustand store `{ token, user, setAuth, clear }` persisted via storage adapter.
- [ ] `useThemeStore.ts`: `{ themePreference, setThemePreference }` persisted.
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: state — zustand stores + MMKV storage split`

## Task 10: api/ — axios client + query/service/type READMEs

**Files:** Create `api/client.ts`, `api/client-runtime-headers.ts`, `api/errors.ts`, `api/queries/README.md`, `api/services/README.md`, `api/types/README.md`, `api/README.md`.

- [ ] `api/client.ts`: axios instance baseURL from `getRuntimeConfig()`, request interceptor injects runtime headers + auth token from `useAuthStore`, response interceptor → `normalizeApiError`.
- [ ] `api/client-runtime-headers.ts`: build headers (platform, app version, device id).
- [ ] `api/errors.ts`: `normalizeApiError`, typed `ApiError`.
- [ ] READMEs in queries/services/types describing per-domain convention.
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: api layer — axios client + interceptors + structure`

## Task 11: hooks/ — bootstrap + lifecycle

**Files:** Create `hooks/useAppBootstrap.ts`, `hooks/usePrivacyShield.ts`, `hooks/useAppUpdateGate.ts`.

- [ ] `useAppBootstrap.ts`: `useEffect` runs in order — `initFirebaseRuntime()` → `initializeSecurity()` → `initAnalytics()` → notifications `init()`; sets `{ ready, error }`; hides splash on ready.
- [ ] `usePrivacyShield.ts`: toggle `expo-screen-capture` from `getRuntimeConfig().allowScreenCapture` (port from source).
- [ ] `useAppUpdateGate.ts`: `expo-in-app-updates` check gate (port lean).
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: hooks — app bootstrap + privacy shield + update gate`

## Task 12: app/_layout.tsx — wire boot + providers

**Files:** Modify `app/_layout.tsx`, `app/index.tsx`.

- [ ] `_layout.tsx`: `SplashScreen.preventAutoHideAsync()`; `RootLayout` calls `useAppBootstrap()`, `usePrivacyShield()`, `useAppUpdateGate()`; renders `SafeAreaProvider > QueryClientProvider > PostHogProvider > Stack`; wires analytics screen_view on pathname change + user-id from `useAuthStore`. Import `./global.css`.
- [ ] `index.tsx`: minimal placeholder `<View>`/`<Text>` (no real UI).
- [ ] Verify: `npx tsc --noEmit` clean.
- [ ] Commit: `feat: root layout — boot integrations + providers`

## Task 13: credentials/ + deployment/ + plugins/ + scripts/

**Files:** Create `credentials/firebase/README.md` + placeholder `google-services.{dev,uat,prod}.json` + `GoogleService-Info.*.plist`; `deployment/firebase/{firebase.json,.firebaserc}`, `deployment/amplify/{amplify.yml,customHttp.yml}`, `deployment/README.md`; `plugins/withNonModularHeaders.js`; `scripts/{eas-profile-command.cjs,check-env-config.cjs,start-expo.cjs}`.

- [ ] `credentials/firebase/`: README explaining drop real config files per env; commit placeholder JSON/plist with dummy structure + `.gitignore` note for real ones.
- [ ] `deployment/firebase/firebase.json`: hosting `public: dist`, SPA rewrite. `.firebaserc` project alias.
- [ ] `deployment/amplify/amplify.yml`: web export build spec (port). `customHttp.yml`: security headers (port).
- [ ] `deployment/README.md`: `firebase deploy --config deployment/firebase/firebase.json`; Amplify build-spec path; eas.json stays root.
- [ ] `plugins/withNonModularHeaders.js`: port from source.
- [ ] `scripts/`: port `eas-profile-command.cjs`, `check-env-config.cjs`, `start-expo.cjs`; wire `package.json` scripts (start, ios, android, build:*, config:*, env:check, lint, format).
- [ ] Verify: `node scripts/check-env-config.cjs` runs; `npx expo config` still resolves with plugin path.
- [ ] Commit: `chore: credentials, deployment, plugins, scripts`

## Task 14: READMEs + root README + final verification

**Files:** `README.md` (root) + any folder missing a `README.md`; `components/README.md`.

- [ ] Root `README.md`: stack, architecture map, integration list, env/build commands, identity note (reused store listings).
- [ ] Ensure every base folder has a `README.md` (app, api, analytics, security, deployment, credentials, config, lib, store, hooks, components, plugins, scripts).
- [ ] `components/README.md`: "UI not built in boilerplate; add per design system."
- [ ] Final verify: `npx tsc --noEmit` clean; `npx expo-doctor` clean; `npx expo export --platform web` succeeds (boot/bundle sanity without native build).
- [ ] Commit: `docs: folder READMEs + root README; boilerplate complete`

---

## Self-Review

- **Spec coverage:** analytics facade (T7), security folder (T6), deployment folder (T13), credentials rename (T13), all carried integrations (T4–T11), identity reuse (T2), no UI (T1/T12), READMEs (T14) — all mapped.
- **Dropped items:** CleverTap/Meta/FB/install-attribution/location/UPI/wealth/lamf/mf — never introduced. Confirmed.
- **Type consistency:** `initializeSecurity`, `getRuntimeConfig`, `initFirebaseRuntime`, `initAnalytics`, `queryClient`, `posthog` used consistently across T5–T12.
- **Verification:** tsc per task; expo-doctor + web export at end (native build needs real credentials, out of scope for boilerplate validation).
