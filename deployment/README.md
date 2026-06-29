# deployment

Deploy-time configuration for shipping the **web export** (`dist/`) to a host.
None of this is baked into the native app binary.

## firebase/ — Firebase Hosting

```bash
npm run web:export
npx -y firebase-tools@latest deploy --only hosting --config deployment/firebase/firebase.json
```

`firebase.json` `public` points at `../../dist` (repo root). `.firebaserc` holds
the project aliases (`dev`, `uat`, `prod`). Select one with
`firebase use <alias>`.

## amplify/ — AWS Amplify Hosting

`amplify.yml` is the build spec (runs `npm run web:export`, publishes `dist/`).
`customHttp.yml` sets the security headers (CSP, HSTS, etc.).

In the Amplify console, set **Build settings → Build spec path** to
`deployment/amplify/amplify.yml` (it is not at repo root).

## Note on paths

`eas.json` stays at the repo root — EAS requires it there. Only hosting configs
live under `deployment/`.
