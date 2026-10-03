'use strict';

const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const REQUIRE_LINE =
  "require_relative '../scripts/patch-googleutilities-nil-key'";
const POST_INSTALL = '  post_install do |installer|\n';
const PATCH_LINE =
  '    GoogleUtilitiesNilKeyPatch.apply(installer.sandbox.root.to_s)';

module.exports = function withGoogleUtilitiesNilKeyGuard(config) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const podfilePath = path.join(
        config.modRequest.platformProjectRoot,
        'Podfile',
      );
      let contents = fs.readFileSync(podfilePath, 'utf8');

      if (!contents.includes(REQUIRE_LINE)) {
        const marker = "require 'json'\n";
        if (!contents.includes(marker)) {
          throw new Error(
            '[withGoogleUtilitiesNilKeyGuard] Podfile require not found.',
          );
        }
        contents = contents.replace(marker, `${marker}${REQUIRE_LINE}\n`);
      }

      if (!contents.includes(PATCH_LINE)) {
        if (!contents.includes(POST_INSTALL)) {
          throw new Error(
            '[withGoogleUtilitiesNilKeyGuard] post_install not found.',
          );
        }
        contents = contents.replace(
          POST_INSTALL,
          `${POST_INSTALL}${PATCH_LINE}\n`,
        );
      }

      fs.writeFileSync(podfilePath, contents);
      return config;
    },
  ]);
};
