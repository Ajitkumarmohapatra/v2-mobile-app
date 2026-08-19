#!/usr/bin/env node
/* global __dirname */
'use strict';

/**
 * Sanity-checks that eas.json and app.json stay in agreement with the expected
 * app identity. Run in CI before a build: `npm run env:check`.
 */

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const easJson = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'eas.json'), 'utf8'),
);
const appJson = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'app.json'), 'utf8'),
);

const EXPECTED = {
  bundleIdentifier: 'app.blinkmoney.in',
  androidPackage: 'app.blinkmoney.in',
  slug: 'mobile-app',
  owner: 'blinkmoney',
  projectId: '4013496b-4867-4f40-bff0-95d72bd002e7',
};

let failures = 0;
function expect(label, actual, expected) {
  if (actual !== expected) {
    console.error(
      `[env:check] ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
    failures += 1;
  }
}

const expo = appJson.expo;
expect(
  'ios.bundleIdentifier',
  expo.ios?.bundleIdentifier,
  EXPECTED.bundleIdentifier,
);
expect('android.package', expo.android?.package, EXPECTED.androidPackage);
expect('slug', expo.slug, EXPECTED.slug);
expect('owner', expo.owner, EXPECTED.owner);
expect('extra.eas.projectId', expo.extra?.eas?.projectId, EXPECTED.projectId);

/**
 * Cleartext HTTP must stay off in the baseline. `app.config.ts` re-enables it
 * for dev and uat only; if the baseline itself flipped to true, prod would ship
 * allowing plain http and nothing else here would notice.
 */
const buildProperties = (expo.plugins ?? []).find(
  (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-build-properties',
);
if (!buildProperties) {
  console.error('[env:check] missing expo-build-properties plugin in app.json');
  failures += 1;
} else {
  expect(
    'expo-build-properties.android.usesCleartextTraffic',
    buildProperties[1]?.android?.usesCleartextTraffic,
    false,
  );
}

for (const profile of ['dev', 'uat', 'prod']) {
  if (!easJson.build?.[profile]) {
    console.error(`[env:check] missing eas build profile: ${profile}`);
    failures += 1;
  }
}

if (failures > 0) {
  console.error(`[env:check] ${failures} problem(s) found.`);
  process.exit(1);
}
console.log('[env:check] OK');
