# plugins

Local Expo config plugins (run during prebuild).

- `withNonModularHeaders.js` — injects `use_modular_headers!` into the generated
  iOS Podfile so `@react-native-firebase` Swift pods compile. Registered in
  `app.json` plugins.
