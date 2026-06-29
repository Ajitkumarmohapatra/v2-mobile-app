# credentials/firebase

Native Firebase credential files baked into the **app binary** at build/prebuild
time. These are NOT the same as `deployment/firebase/` (which is web hosting).

`app.config.ts` selects the file per `APP_ENV`:

| APP_ENV | Android                     | iOS                             |
| ------- | --------------------------- | ------------------------------- |
| dev     | `google-services.dev.json`  | `GoogleService-Info.dev.plist`  |
| uat     | `google-services.uat.json`  | `GoogleService-Info.uat.plist`  |
| prod    | `google-services.prod.json` | `GoogleService-Info.prod.plist` |

## Setup

1. Download each env's config from the Firebase console
   (Project settings → Your apps, package/bundle `app.blinkmoney.in`).
2. Save them here with the exact names above.
3. The real files are git-ignored (see root `.gitignore`) — never commit secrets.
   Use `*.example.json` / `*.example.plist` here as the shape reference.

Without these files, `expo prebuild` / EAS build will fail at the Firebase step.
