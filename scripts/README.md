# scripts

Build/release helper scripts (run via npm scripts).

- `eas-profile-command.cjs` — wraps `expo config` / `eas build` / `eas update`
  with the right `APP_ENV` per channel. Used by `config:*`, `build:*`,
  `update:*` npm scripts.
- `check-env-config.cjs` — asserts `app.json` + `eas.json` match the expected
  app identity (bundle id, package, slug, owner, EAS projectId). Run as
  `npm run env:check` in CI before builds.
