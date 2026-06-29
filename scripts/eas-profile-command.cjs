#!/usr/bin/env node
'use strict';

/**
 * Thin wrapper that runs Expo / EAS commands with the correct APP_ENV for a
 * given channel (dev | uat | prod). Keeps env wiring in one place.
 *
 *   node scripts/eas-profile-command.cjs config <dev|uat|prod>
 *   node scripts/eas-profile-command.cjs build <android|ios|all> <dev|uat|prod> [--local]
 *   node scripts/eas-profile-command.cjs update <uat|prod>
 */

const { spawnSync } = require('node:child_process');

const PROFILES = ['dev', 'uat', 'prod'];
const [, , command, ...args] = process.argv;

function usage() {
  console.error(
    'Usage:\n' +
      '  config <dev|uat|prod>\n' +
      '  build <android|ios|all> <dev|uat|prod> [--local]\n' +
      '  update <uat|prod>',
  );
  process.exit(2);
}

function assertProfile(value) {
  if (!PROFILES.includes(value)) usage();
  return value;
}

function run(bin, runArgs, profile) {
  const result = spawnSync(bin, runArgs, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      NODE_ENV: profile === 'dev' ? 'development' : 'production',
      APP_ENV: profile,
      EAS_BUILD_PROFILE: profile,
    },
  });
  process.exit(result.status ?? 1);
}

if (command === 'config') {
  const profile = assertProfile(args[0]);
  run('npx', ['expo', 'config', '--type', 'public'], profile);
} else if (command === 'build') {
  const platform = args[0];
  const profile = assertProfile(args[1]);
  const local = args.includes('--local') ? ['--local'] : [];
  if (!['android', 'ios', 'all'].includes(platform)) usage();
  run(
    'npx',
    ['eas', 'build', '-p', platform, '--profile', profile, ...local],
    profile,
  );
} else if (command === 'update') {
  const profile = assertProfile(args[0]);
  run('npx', ['eas', 'update', '--channel', profile], profile);
} else {
  usage();
}
