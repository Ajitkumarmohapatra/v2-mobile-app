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
  appleTeamId: 'Y9CVT23V8H',
  ascAppId: '6784565367',
  appleId: 'varun.bhandia@blinkmoney.in',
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

/* ── iOS ─────────────────────────────────────────────────────────────────── */

/**
 * Apple identity. Same App Store record as v1 — v2 is a UI rewrite of the same
 * app, not a new listing — so these three must never drift.
 */
const iosSubmit = easJson.submit?.production?.ios ?? {};
expect('submit.production.ios.appleId', iosSubmit.appleId, EXPECTED.appleId);
expect('submit.production.ios.ascAppId', iosSubmit.ascAppId, EXPECTED.ascAppId);
expect(
  'submit.production.ios.appleTeamId',
  iosSubmit.appleTeamId,
  EXPECTED.appleTeamId,
);

/**
 * `supportsTablet` without `requireFullScreen` opts the app into iPad
 * multitasking, which Apple only accepts when all four orientations are
 * declared. This app is portrait-only, so the pair has to stay in agreement.
 */
if (expo.ios?.supportsTablet && expo.ios?.requireFullScreen !== true) {
  console.error(
    '[env:check] ios.supportsTablet requires ios.requireFullScreen: true ' +
      '(portrait-only apps cannot support iPad multitasking).',
  );
  failures += 1;
}

/**
 * The App Check module map plugin is what makes the Swift bridging header see
 * `RNFBAppCheckModule` under `use_modular_headers!`. Dropping it turns every
 * iOS build into a compile error, and only at the Xcode stage.
 */
for (const plugin of [
  './plugins/withNonModularHeaders',
  './plugins/withAppCheckModuleMap',
]) {
  const present = (expo.plugins ?? []).some(
    (entry) =>
      entry === plugin || (Array.isArray(entry) && entry[0] === plugin),
  );
  if (!present) {
    console.error(`[env:check] missing iOS config plugin: ${plugin}`);
    failures += 1;
  }
}

/**
 * A local Expo module declaring the `apple` platform is only linked when a
 * podspec sits beside its Swift sources; without one it silently vanishes from
 * the iOS build instead of failing it.
 */
for (const moduleName of fs.readdirSync(path.join(repoRoot, 'modules'))) {
  const configPath = path.join(
    repoRoot,
    'modules',
    moduleName,
    'expo-module.config.json',
  );
  if (!fs.existsSync(configPath)) continue;
  const moduleConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (!(moduleConfig.platforms ?? []).includes('apple')) continue;

  const appleDir = ['ios', 'apple']
    .map((dir) => path.join(repoRoot, 'modules', moduleName, dir))
    .find((dir) => fs.existsSync(dir));
  const hasPodspec =
    appleDir &&
    fs.readdirSync(appleDir).some((file) => file.endsWith('.podspec'));
  if (!hasPodspec) {
    console.error(
      `[env:check] modules/${moduleName} declares the apple platform but ships no .podspec; it will not be linked into iOS builds.`,
    );
    failures += 1;
  }
}

/**
 * Universal links only open the app for paths the association file lists, so
 * every https app-link path the manifest claims on Android needs a match here.
 */
const aasaPath = path.join(
  repoRoot,
  'public',
  '.well-known',
  'apple-app-site-association',
);
if (!fs.existsSync(aasaPath)) {
  console.error(
    '[env:check] missing public/.well-known/apple-app-site-association',
  );
  failures += 1;
} else {
  const aasa = JSON.parse(fs.readFileSync(aasaPath, 'utf8'));
  const detail = aasa.applinks?.details?.[0] ?? {};
  expect(
    'apple-app-site-association appIDs',
    (detail.appIDs ?? []).join(','),
    `${EXPECTED.appleTeamId}.${EXPECTED.bundleIdentifier}`,
  );

  const patterns = (detail.components ?? []).map((component) => component['/']);
  const androidPrefixes = new Set(
    (expo.android?.intentFilters ?? [])
      .flatMap((filter) => filter.data ?? [])
      .filter((data) => data.scheme === 'https' && data.pathPrefix)
      .map((data) => data.pathPrefix),
  );
  for (const prefix of androidPrefixes) {
    if (!patterns.includes(prefix)) {
      console.error(
        `[env:check] apple-app-site-association does not cover "${prefix}", which Android app links claim.`,
      );
      failures += 1;
    }
  }
}

if (failures > 0) {
  console.error(`[env:check] ${failures} problem(s) found.`);
  process.exit(1);
}
console.log('[env:check] OK');
