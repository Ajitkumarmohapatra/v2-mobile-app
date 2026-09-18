#!/usr/bin/env node
/* global __dirname */
'use strict';

const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SCENE_REQUIRED_FROM_SDK = 27;

class GuardError extends Error {}

function fail(lines) {
  throw new GuardError(lines.join('\n'));
}

function majorOf(version) {
  const match = /^(\d+)/.exec(String(version ?? ''));
  return match ? Number(match[1]) : null;
}

function expoSdkMajor() {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'node_modules/expo/package.json'), 'utf8'),
  );
  return majorOf(pkg.version);
}

function sceneSupportEnabled(profile) {
  const result = spawnSync(
    'npx',
    ['expo', 'config', '--type', 'public', '--json'],
    {
      cwd: ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: profile === 'dev' ? 'development' : 'production',
        APP_ENV: profile,
        CI: '1',
      },
    },
  );
  if (result.status !== 0) {
    fail([
      '[ios-sdk-guard] Could not resolve the Expo config:',
      result.stderr || result.stdout,
    ]);
  }

  // `expo config` may print warnings before the JSON.
  const start = result.stdout.indexOf('{');
  const config = JSON.parse(result.stdout.slice(start));
  const plugins = Array.isArray(config.plugins) ? config.plugins : [];

  for (const plugin of plugins) {
    if (!Array.isArray(plugin) || plugin[0] !== 'expo-build-properties')
      continue;
    const ios = (plugin[1] && plugin[1].ios) || {};
    if (ios.enableSceneSupport === true) return true;
  }
  return false;
}

function sceneSupportSatisfied(profile) {
  const sdk = expoSdkMajor();
  if (sdk === null) fail(['[ios-sdk-guard] Cannot read expo version.']);
  if (sdk >= 58) return { ok: true, sdk, reason: 'SDK 58+ is scene-based' };
  if (sdk === 57 && sceneSupportEnabled(profile)) {
    return { ok: true, sdk, reason: 'SDK 57 with ios.enableSceneSupport' };
  }
  return { ok: false, sdk };
}

function xcodeInfo() {
  const version = execFileSync('xcodebuild', ['-version'], {
    encoding: 'utf8',
  });
  const sdks = JSON.parse(
    execFileSync('xcodebuild', ['-showsdks', '-json'], { encoding: 'utf8' }),
  );
  const iphoneos = sdks.find((sdk) => sdk.platform === 'iphoneos');
  const developerDir = execFileSync('xcode-select', ['-p'], {
    encoding: 'utf8',
  }).trim();
  return {
    xcode: version.split('\n')[0].trim(),
    developerDir: process.env.DEVELOPER_DIR || developerDir,
    iosSdk: iphoneos ? iphoneos.sdkVersion : null,
  };
}

function remedies(profile) {
  return [
    '',
    'Ways out:',
    '  1. Build in the cloud, where the image pins an Xcode this SDK supports:',
    `       npm run build:ios:${profile}`,
    '  2. Point this build at an Xcode 26 install (download one from',
    '     developer.apple.com/download if this Mac only has Xcode 27):',
    '       DEVELOPER_DIR=/Applications/Xcode-26.app/Contents/Developer \\',
    `         npm run build:ios:${profile}:local`,
    '  3. Move the app to Expo SDK 57+ with ios.enableSceneSupport (or SDK 58).',
    '',
    'See TN3187 and https://github.com/expo/fyi/blob/main/ios-scene-lifecycle.md',
  ];
}

function preflight(profile) {
  const xcode = xcodeInfo();
  const sdkMajor = majorOf(xcode.iosSdk);
  console.log(
    `[ios-sdk-guard] ${xcode.xcode} · iOS SDK ${xcode.iosSdk ?? '?'} · ${xcode.developerDir}`,
  );

  if (sdkMajor === null) {
    fail(['[ios-sdk-guard] No iphoneos SDK found in the selected Xcode.']);
  }
  if (sdkMajor < SCENE_REQUIRED_FROM_SDK) {
    console.log(
      `[ios-sdk-guard] iOS ${xcode.iosSdk} SDK does not enforce the scene life cycle; ok.`,
    );
    return;
  }

  const scene = sceneSupportSatisfied(profile);
  if (scene.ok) {
    console.log(`[ios-sdk-guard] ${scene.reason}; iOS ${xcode.iosSdk} SDK ok.`);
    return;
  }

  fail([
    `[ios-sdk-guard] Refusing to link against the iOS ${xcode.iosSdk} SDK.`,
    `  Expo SDK ${scene.sdk} has no UIKit scene life cycle, and iOS 27 refuses to`,
    '  launch iOS-27-SDK apps without one. The binary would crash at launch on',
    '  every iOS 27 device and report nothing (this is what shipped as 2.1.9).',
    ...remedies(profile),
  ]);
}

function readIpaInfoPlist(ipaPath) {
  const list = execFileSync('unzip', ['-Z1', ipaPath], { encoding: 'utf8' });
  const entry = list
    .split('\n')
    .find((line) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(line));
  if (!entry) fail([`[ios-sdk-guard] No app Info.plist inside ${ipaPath}`]);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ios-sdk-guard-'));
  try {
    execFileSync('unzip', ['-q', '-o', ipaPath, entry, '-d', dir]);
    const plist = path.join(dir, entry);
    const read = (key) => {
      const r = spawnSync(
        '/usr/libexec/PlistBuddy',
        ['-c', `Print :${key}`, plist],
        {
          encoding: 'utf8',
        },
      );
      return r.status === 0 ? r.stdout.trim() : null;
    };
    return {
      version: read('CFBundleShortVersionString'),
      build: read('CFBundleVersion'),
      xcode: read('DTXcode'),
      sdk: read('DTSDKName'),
      platformVersion: read('DTPlatformVersion'),
      sceneManifest: read('UIApplicationSceneManifest') !== null,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function verify(ipaPath) {
  if (!ipaPath || !fs.existsSync(ipaPath)) {
    fail([`[ios-sdk-guard] verify: no such file: ${ipaPath}`]);
  }
  const info = readIpaInfoPlist(ipaPath);
  console.log(
    `[ios-sdk-guard] ${path.basename(ipaPath)} → ${info.version} (${info.build}) ` +
      `linked with ${info.sdk} (DTXcode ${info.xcode}), ` +
      `scene manifest ${info.sceneManifest ? 'present' : 'absent'}`,
  );

  const sdkMajor = majorOf(info.platformVersion);
  if (
    sdkMajor !== null &&
    sdkMajor >= SCENE_REQUIRED_FROM_SDK &&
    !info.sceneManifest
  ) {
    fail([
      `[ios-sdk-guard] ${path.basename(ipaPath)} is linked against the iOS ${info.platformVersion} SDK`,
      '  but carries no UIApplicationSceneManifest. It will not launch on iOS 27.',
      '  Do not submit this build.',
    ]);
  }
  console.log('[ios-sdk-guard] binary ok.');
}

function main() {
  const [, , command, arg] = process.argv;
  if (command === 'preflight' && ['dev', 'uat', 'prod'].includes(arg)) {
    return preflight(arg);
  }
  if (command === 'verify' && arg) return verify(arg);
  console.error(
    'Usage:\n' +
      '  ios-sdk-guard.cjs preflight <dev|uat|prod>\n' +
      '  ios-sdk-guard.cjs verify <app.ipa>',
  );
  process.exit(2);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    if (error instanceof GuardError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}

module.exports = { preflight, verify };
