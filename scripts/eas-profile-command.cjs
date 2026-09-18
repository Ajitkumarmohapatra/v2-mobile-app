#!/usr/bin/env node
/* global __dirname */
'use strict';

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

function run(bin, runArgs, profile, { after } = {}) {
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
  if (result.status === 0 && after) after();
  process.exit(result.status ?? 1);
}

function iosSdkGuard(command, ...guardArgs) {
  const result = spawnSync(
    process.execPath,
    [path.join(__dirname, 'ios-sdk-guard.cjs'), command, ...guardArgs],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function newestIpaSince(startedAt) {
  const root = path.join(__dirname, '..');
  const candidates = fs
    .readdirSync(root)
    .filter((name) => name.endsWith('.ipa'))
    .map((name) => path.join(root, name))
    .filter((file) => fs.statSync(file).mtimeMs >= startedAt)
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return candidates[0] ?? null;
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

  const guardIos = local.length > 0 && platform !== 'android';
  if (guardIos) iosSdkGuard('preflight', profile);
  const startedAt = Date.now();

  run(
    bin,
    [...prefix, 'build', '-p', platform, '--profile', profile, ...local],
    profile,
    {
      after: () => {
        if (!guardIos) return;
        const ipa = newestIpaSince(startedAt);
        if (!ipa) {
          console.warn(
            '[eas-profile-command] No .ipa found to verify; check the build output path.',
          );
          return;
        }
        iosSdkGuard('verify', ipa);
      },
    },
  );
} else if (command === 'update') {
  const profile = assertProfile(args[0]);
  const [bin, prefix] = easCommand();
  run(bin, [...prefix, 'update', '--channel', profile], profile);
} else {
  usage();
}
