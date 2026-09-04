#!/usr/bin/env node
/* global __dirname, Buffer */
'use strict';

/**
 * Compute the 11-character SMS Retriever app hash for a package + keystore.
 *
 * Play Services only delivers an OTP SMS to the app when the message looks
 * like this (last line = this hash, under 140 bytes, starts with <#>):
 *
 *   <#> Your BlinkMoney OTP is 123456
 *   FA+9qCX9VSu
 *
 * Hashes differ per package and signing cert:
 *   com.mridulmathur.blinkmoney  — debug / UAT
 *   app.blinkmoney.in            — prod (use Play App Signing cert, not only upload)
 *
 * Usage:
 *   node scripts/android-sms-retriever-hash.cjs
 *   node scripts/android-sms-retriever-hash.cjs --package app.blinkmoney.in --keystore path --alias key --storepass ...
 *
 * Prefer `getAppHash()` on a real device (`[sms-retriever] app hash` in Metro
 * on __DEV__) when the keystore is not on this machine (EAS / Play).
 *
 * Auth OTP request may send `appHash` so the gateway can append the right
 * hash for this install. Until the API honours it, hardcode per environment.
 */

const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function resolveRepoRoot() {
  const fromScript = path.resolve(__dirname, '..');
  return fs.existsSync(path.join(fromScript, 'package.json'))
    ? fromScript
    : process.cwd();
}

const repoRoot = resolveRepoRoot();

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return null;
  return process.argv[index + 1] ?? null;
}

function exportCertDer(keystore, alias, storepass) {
  const result = spawnSync(
    'keytool',
    [
      '-exportcert',
      '-keystore',
      keystore,
      '-alias',
      alias,
      '-storepass',
      storepass,
    ],
    { encoding: 'buffer' },
  );
  if (result.error || result.status !== 0) {
    const err = `${result.stderr ?? result.error ?? 'keytool failed'}`;
    throw new Error(err.toString());
  }
  return result.stdout;
}

/** Google AppSignatureHelper: first 9 bytes of SHA-256, Base64, 11 chars. */
function smsRetrieverHash(packageName, certDer) {
  const signatureHex = Buffer.from(certDer).toString('hex');
  const digest = crypto
    .createHash('sha256')
    .update(`${packageName} ${signatureHex}`, 'utf8')
    .digest();
  return digest
    .subarray(0, 9)
    .toString('base64')
    .replace(/=+$/, '')
    .slice(0, 11);
}

function printHash(label, packageName, keystore, alias, storepass) {
  if (!fs.existsSync(keystore)) {
    console.log(`  skip ${label} — ${keystore} not found`);
    return;
  }
  try {
    const der = exportCertDer(keystore, alias, storepass);
    console.log(`  ${packageName}  (${label})`);
    console.log(`    ${smsRetrieverHash(packageName, der)}`);
  } catch (error) {
    console.log(
      `  fail ${label}: ${error instanceof Error ? error.message : error}`,
    );
  }
}

function main() {
  const packageName = argValue('--package') ?? 'com.mridulmathur.blinkmoney';
  const keystore = argValue('--keystore');
  const alias = argValue('--alias') ?? 'androiddebugkey';
  const storepass = argValue('--storepass') ?? 'android';

  console.log('\nSMS Retriever hashes');
  console.log(
    'SMS must start with <#> , stay under 140 bytes, and end with this hash.\n',
  );

  if (keystore) {
    printHash(keystore, packageName, path.resolve(keystore), alias, storepass);
    return;
  }

  printHash(
    'android/app/debug.keystore (expo run:android)',
    'com.mridulmathur.blinkmoney',
    path.join(repoRoot, 'android', 'app', 'debug.keystore'),
    'androiddebugkey',
    'android',
  );
  printHash(
    '~/.android/debug.keystore (SDK default)',
    'com.mridulmathur.blinkmoney',
    path.join(require('node:os').homedir(), '.android', 'debug.keystore'),
    'androiddebugkey',
    'android',
  );
}

main();
