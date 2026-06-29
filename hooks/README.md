# hooks

Shared React hooks.

- `useAppBootstrap.ts` — orchestrates app start-up: Firebase → security →
  analytics → notifications, then hides the splash. Returns `{ ready, error,
  security }`. Mount once in the root layout.
- `usePrivacyShield.ts` — applies the screen-capture shield per env policy.
- `useAppUpdateGate.ts` — prompts for native store updates on launch
  (best-effort; never blocks).

Feature-specific hooks belong next to their feature, not here.
