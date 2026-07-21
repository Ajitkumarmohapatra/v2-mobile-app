'use strict';

const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'org.gradle.jvmargs';

module.exports = function withGradleJvmArgs(config, { jvmArgs } = {}) {
  const value = jvmArgs ?? '-Xmx6144m -XX:MaxMetaspaceSize=2048m';

  return withGradleProperties(config, (config) => {
    const existing = config.modResults.find(
      (item) => item.type === 'property' && item.key === KEY,
    );

    if (existing) {
      existing.value = value;
    } else {
      config.modResults.push({ type: 'property', key: KEY, value });
    }

    return config;
  });
};
