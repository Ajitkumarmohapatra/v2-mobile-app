# app

Expo Router routes. File-based routing — every file here is a screen or layout.

- `_layout.tsx` — root layout. Mounts providers (SafeArea, Query, PostHog,
  GestureHandler) and runs `useAppBootstrap` / `usePrivacyShield` /
  `useAppUpdateGate`. Wires analytics screen-views and user identification.
- `index.tsx` — placeholder landing route. **The boilerplate ships no feature
  UI** — build real screens here per the design system.
- `global.css` — NativeWind/Tailwind entry (imported by `_layout.tsx`).

Keep route files thin: fetch via `api/` query hooks, render `components/app`.
