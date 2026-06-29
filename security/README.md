# security

All app-hardening modules in one place. Orchestrated by `initializeSecurity`,
called from `useAppBootstrap`.

- `security.ts` — metro resolver stub re-exporting the platform file.
- `security.native.ts` — runs SSL pinning → App Check → screen shield →
  device-integrity check; returns `{ integrityCompromised, blocked }`.
- `security.web.ts` — no-op (web has no native attestation).
- `ssl-pinning.ts` — `react-native-ssl-public-key-pinning`; pins come from
  `config/env.ts` per env (empty map = disabled).
- `jailbreak.ts` — `jail-monkey` root/jailbreak/hook detection.
- `app-check.ts` — Firebase App Check (Play Integrity / App Attest).
- `privacy-shield.ts` — `expo-screen-capture` enable/disable, policy-driven.

Policy flags (`enforceJailbreakBlock`, `allowScreenCapture`, `sslPins`) live in
`config/env.ts`. The hook `hooks/usePrivacyShield` ties the shield to the
component lifecycle.
