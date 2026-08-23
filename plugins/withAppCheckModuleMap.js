'use strict';

const { withXcodeProject } = require('expo/config-plugins');

/**
 * `@react-native-firebase/app-check` generates the App Check bootstrap into
 * `AppDelegate.swift` and reaches its Obj-C header through the bridging header.
 * With `use_modular_headers!` in force (see `withNonModularHeaders`) clang will
 * not read that header unless it is handed the pod's module map explicitly, so
 * the Swift compile fails on `RNFBAppCheckModule` being unavailable.
 *
 * Pointing both the Swift and the C compiler at the generated module map is the
 * fix. Applied to the app target only — it is the one carrying a bridging
 * header — and re-applied on every prebuild because CNG regenerates the project.
 */
const MODULE_MAP =
  '$(PODS_ROOT)/Headers/Public/RNFBAppCheck/RNFBAppCheck.modulemap';
const MODULE_MAP_FLAG = `-fmodule-map-file=${MODULE_MAP}`;

/**
 * Append to a build setting that other mods also write.
 *
 * `OTHER_SWIFT_FLAGS` already carries Expo's `-D EXPO_CONFIGURATION_*` define
 * by the time this runs, so assigning a fresh array would silently drop it.
 * node-xcode stores values pre-quoted and in either scalar or list form, hence
 * the two branches.
 */
function appendFlags(settings, key, flags) {
  const existing = settings[key];

  if (Array.isArray(existing)) {
    settings[key] = [...existing, ...flags.map((flag) => `"${flag}"`)];
    return;
  }

  if (typeof existing === 'string') {
    const unquoted = existing.replace(/^"(.*)"$/s, '$1');
    settings[key] = `"${unquoted} ${flags.join(' ')}"`;
    return;
  }

  settings[key] = ['"$(inherited)"', ...flags.map((flag) => `"${flag}"`)];
}

module.exports = function withAppCheckModuleMap(config) {
  return withXcodeProject(config, (config) => {
    const project = config.modResults;
    const buildConfigs = project.pbxXCBuildConfigurationSection();

    for (const key of Object.keys(buildConfigs)) {
      const entry = buildConfigs[key];
      if (typeof entry !== 'object' || !entry.buildSettings) continue;

      const settings = entry.buildSettings;
      // Only the app target carries a bridging header.
      if (!settings.SWIFT_OBJC_BRIDGING_HEADER) continue;
      if (JSON.stringify(settings).includes('RNFBAppCheck.modulemap')) continue;

      appendFlags(settings, 'OTHER_SWIFT_FLAGS', ['-Xcc', MODULE_MAP_FLAG]);
      appendFlags(settings, 'OTHER_CFLAGS', [MODULE_MAP_FLAG]);
    }

    return config;
  });
};
