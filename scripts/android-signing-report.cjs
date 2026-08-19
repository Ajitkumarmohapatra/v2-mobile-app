#!/usr/bin/env node
/* global __dirname */
'use strict';

/**
 * Compare the certificates this project's builds are signed with against the
 * ones registered for Google Sign-In.
 *
 *   node scripts/android-signing-report.cjs [path/to/app.apk ...]
 *
 * `@react-native-google-signin` uses the legacy `GoogleSignInClient` with
 * `requestIdToken(webClientId)` (play-services-auth), which only issues an ID
 * token when an Android OAuth client exists for the calling app's **package
 * name + signing SHA-1** in the same Cloud project as that web client. No
 * match means DEVELOPER_ERROR (status 10): the picker never opens and the app
 * says "Google verification isn't set up for this app version".
 *
 * Each way of building signs with a different certificate — `expo run:android`
 * with ~/.android/debug.keystore, EAS with the project's release keystore, a
 * Play install with the Play App Signing certificate — and a client holds
 * exactly one SHA-1, so each needs its own registration.
 *
 * Registered fingerprints are read from `credentials/firebase/*.json`, which
 * mirrors what the Firebase/Cloud project had when the file was downloaded.
 * Re-download it after adding a fingerprint, or the comparison goes stale.
 *
 * The EAS release fingerprint is not discoverable offline:
 *   eas credentials --platform android   → Keystore → SHA1 Fingerprint
 * Pass it as `--eas <sha1>` to include it in the comparison.
 */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

/** Run from the repo, or from wherever the file was copied to. */
function resolveRepoRoot() {
  const fromScript = path.resolve(__dirname, '..');
  return fs.existsSync(path.join(fromScript, 'package.json'))
    ? fromScript
    : process.cwd();
}

const repoRoot = resolveRepoRoot();
const credentialsDir = path.join(repoRoot, 'credentials', 'firebase');

const normalise = (fingerprint) =>
  fingerprint.replace(/[^0-9a-fA-F]/g, '').toLowerCase();

const pretty = (hex) => (hex.match(/../g) ?? []).join(':').toUpperCase();

/** Pull the SHA1 line out of a keytool run, whichever stream it lands on. */
function keytoolSha1(args) {
  const result = spawnSync('keytool', args, { encoding: 'utf8' });
  if (result.error) return null;
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  const match = output.match(/SHA1:\s*([0-9A-F:]+)/i);
  return match ? normalise(match[1]) : null;
}

/** Certificates the local machine can prove: the debug key, plus any APKs. */
function localCertificates() {
  const found = [];

  const debugKeystore = path.join(os.homedir(), '.android', 'debug.keystore');
  if (fs.existsSync(debugKeystore)) {
    const sha1 = keytoolSha1([
      '-list',
      '-v',
      '-keystore',
      debugKeystore,
      '-alias',
      'androiddebugkey',
      '-storepass',
      'android',
      '-keypass',
      'android',
    ]);
    if (sha1) found.push({ label: 'debug keystore (expo run:android)', sha1 });
  }

  for (const apk of process.argv.slice(2).filter((a) => a.endsWith('.apk'))) {
    const sha1 = keytoolSha1(['-printcert', '-jarfile', path.resolve(apk)]);
    if (sha1) found.push({ label: `apk ${path.basename(apk)}`, sha1 });
  }

  const easFlag = process.argv.indexOf('--eas');
  if (easFlag !== -1 && process.argv[easFlag + 1]) {
    found.push({
      label: 'EAS release keystore (--eas)',
      sha1: normalise(process.argv[easFlag + 1]),
    });
  }

  return found;
}

/** Android OAuth clients registered in each google-services file. */
function registeredCertificates() {
  if (!fs.existsSync(credentialsDir)) return [];
  const registered = [];

  for (const file of fs.readdirSync(credentialsDir)) {
    if (!file.startsWith('google-services.') || !file.endsWith('.json'))
      continue;
    if (file.includes('.example.')) continue;

    let parsed;
    try {
      parsed = JSON.parse(
        fs.readFileSync(path.join(credentialsDir, file), 'utf8'),
      );
    } catch {
      console.error(`  (could not parse ${file})`);
      continue;
    }

    for (const client of parsed.client ?? []) {
      const pkg = client.client_info?.android_client_info?.package_name ?? '?';
      for (const oauth of client.oauth_client ?? []) {
        const hash = oauth.android_info?.certificate_hash;
        if (!hash) continue;
        registered.push({
          file,
          package: oauth.android_info?.package_name ?? pkg,
          sha1: normalise(hash),
        });
      }
    }
  }
  return registered;
}

const local = localCertificates();
const registered = registeredCertificates();

console.log('\nCertificates this project signs with');
if (local.length === 0) {
  console.log('  none found — pass an .apk path, or --eas <sha1>');
}
for (const cert of local) {
  const matches = registered.filter((r) => r.sha1 === cert.sha1);
  const status = matches.length
    ? `registered for ${[...new Set(matches.map((m) => m.package))].join(', ')}`
    : 'NOT REGISTERED — Google Sign-In will fail with DEVELOPER_ERROR';
  console.log(`  ${pretty(cert.sha1)}`);
  console.log(`    ${cert.label}`);
  console.log(`    ${status}`);
}

console.log('\nAndroid OAuth clients in credentials/firebase');
if (registered.length === 0) {
  console.log(
    '  none found. The real google-services.*.json files are git-ignored —\n' +
      '  this comparison only works on a machine that has them.',
  );
}
for (const entry of registered) {
  console.log(`  ${pretty(entry.sha1)}  ${entry.package}  (${entry.file})`);
}

console.log(
  '\nA fingerprint missing above is registered fastest through Firebase\n' +
    'console → Project settings → your Android app → Add fingerprint, which\n' +
    'creates the matching Cloud OAuth client for you. Re-download\n' +
    'google-services.json afterwards to keep this report accurate.\n' +
    'Play Store installs are re-signed: register the Play App Signing\n' +
    'certificate too (Play Console → Test and release → App integrity).',
);
