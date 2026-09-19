'use strict';

const {
  withAppBuildGradle,
  withGradleProperties,
} = require('expo/config-plugins');

const DEFAULT_PROGUARD = 'getDefaultProguardFile("proguard-android.txt")';
const OPTIMIZE_PROGUARD =
  'getDefaultProguardFile("proguard-android-optimize.txt")';

const SHRINK_KEY = 'android.r8.optimizedResourceShrinking';

function withOptimizeProguardFile(config) {
  return withAppBuildGradle(config, (config) => {
    const { contents } = config.modResults;
    if (contents.includes(OPTIMIZE_PROGUARD)) return config;
    if (!contents.includes(DEFAULT_PROGUARD)) {
      throw new Error(
        `withR8Optimization: expected ${DEFAULT_PROGUARD} in android/app/build.gradle`,
      );
    }
    config.modResults.contents = contents.replace(
      DEFAULT_PROGUARD,
      OPTIMIZE_PROGUARD,
    );
    return config;
  });
}

function withOptimizedResourceShrinking(config) {
  return withGradleProperties(config, (config) => {
    const existing = config.modResults.find(
      (item) => item.type === 'property' && item.key === SHRINK_KEY,
    );
    if (existing) {
      existing.value = 'true';
    } else {
      config.modResults.push({
        type: 'property',
        key: SHRINK_KEY,
        value: 'true',
      });
    }
    return config;
  });
}

module.exports = function withR8Optimization(config) {
  return withOptimizedResourceShrinking(withOptimizeProguardFile(config));
};
