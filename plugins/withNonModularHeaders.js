'use strict';

const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const SENTINEL = 'use_modular_headers!';

/**
 * @react-native-firebase pulls in Firebase Swift pods (FirebaseCoreInternal,
 * AppCheckCore, FirebaseSessions, …) that depend on pods which "do not define
 * modules" (GoogleUtilities, nanopb, …). CocoaPods offers two fixes: enable
 * `use_frameworks!` OR `use_modular_headers!`.
 *
 * `use_frameworks!` turns every pod into a clang framework module, which the
 * RNFB Obj-C sources can't compile. So we use the other route:
 * `use_modular_headers!` gives the Swift pods their module maps while leaving
 * the React/RNFB pods as plain static libraries.
 *
 * Injected into the CNG-generated Podfile because prebuild regenerates it.
 */
module.exports = function withNonModularHeaders(config) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const podfilePath = path.join(
        config.modRequest.platformProjectRoot,
        'Podfile',
      );
      let contents = fs.readFileSync(podfilePath, 'utf8');

      if (contents.includes(SENTINEL)) {
        return config;
      }

      const targetMatch = contents.match(/^target ['"][^'"]+['"] do/m);
      if (!targetMatch) {
        throw new Error(
          '[withNonModularHeaders] Could not find target block in Podfile.',
        );
      }
      contents = contents.replace(
        targetMatch[0],
        `${SENTINEL}\n\n${targetMatch[0]}`,
      );

      fs.writeFileSync(podfilePath, contents);
      return config;
    },
  ]);
};
