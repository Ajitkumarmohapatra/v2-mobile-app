#!/usr/bin/env node
/* global __dirname */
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
const fs = require('node:fs');
const path = require('node:path');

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

/**
 * Resolve the EAS binary. `npx eas` does not work: npm resolves the bare name
 * to a registry package called `eas` (which ships no executable) and never
 * looks at globally installed bins. Prefer the local install, then a global
 * `eas` on PATH, and only fall back to fetching `eas-cli` through npx.
 */
function easCommand() {
  const local = path.join(
    __dirname,
    '..',
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'eas.cmd' : 'eas',
  );
  if (fs.existsSync(local)) return [local, []];

  const lookup = process.platform === 'win32' ? 'where' : 'which';
  const found = spawnSync(lookup, ['eas'], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
  if (found.status === 0) return ['eas', []];

  return ['npx', ['eas-cli']];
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
  const [bin, prefix] = easCommand();
  run(
    bin,
    [...prefix, 'build', '-p', platform, '--profile', profile, ...local],
    profile,
  );
} else if (command === 'update') {
  const profile = assertProfile(args[0]);
  const [bin, prefix] = easCommand();
  run(bin, [...prefix, 'update', '--channel', profile], profile);
} else {
  usage();
}
