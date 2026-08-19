#!/usr/bin/env node
/* global __dirname */
'use strict';

/**
 * Compare the certificates this project's builds are signed with against the
 * ones registered for Google Sign-In.
 *
 *   node scripts/android-signing-report.cjs [--eas [sha1]] [path/to/app.apk ...]
 *
 * `@react-native-google-signin` uses the legacy `GoogleSignInClient` with
 * `requestIdToken(webClientId)` (play-services-auth), which only issues an ID
 * token when an Android OAuth client exists for the calling app's **package
 * name + signing SHA-1** in the same Cloud project as that web client. No
 * match means DEVELOPER_ERROR (status 10): the picker never opens and the app
 * says "Google verification isn't set up for this app version".
 *
 * Each way of building signs with a different certificate — `expo run:android`
 * with the debug keystore Gradle points at, EAS with the project's release
 * keystore, a Play install with the Play App Signing certificate — and a
 * client holds exactly one SHA-1, so each needs its own registration.
 *
 * Registered fingerprints come from the Firebase Management API, one call per
 * Android app named in `credentials/firebase/*.json` (needs `firebase login`).
 * `--offline` skips those calls and falls back to the `oauth_client` arrays in
 * those files — but note current Firebase projects leave `oauth_client` empty
 * even when the SHA is registered, so an offline run under-reports and its
 * verdict is advisory only.
 *
 * `--eas` with no value pulls the release keystore fingerprints straight from
 * EAS (needs `eas login`); pass `--eas <sha1>` to supply one by hand instead.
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

function debugKeystoreSha1(file) {
  return keytoolSha1([
    '-list',
    '-v',
    '-keystore',
    file,
    '-alias',
    'androiddebugkey',
    '-storepass',
    'android',
    '-keypass',
    'android',
  ]);
}

/**
 * The debug key `expo run:android` actually signs with. Gradle's debug
 * signingConfig is `storeFile file('debug.keystore')`, resolved against the
 * `android/app` module directory — NOT `~/.android/debug.keystore`, which the
 * Android SDK tools use and which this project never reads. `android/` is
 * CNG-generated, so before the first prebuild there is nothing to fingerprint.
 */
function projectDebugCertificate() {
  const projectKeystore = path.join(
    repoRoot,
    'android',
    'app',
    'debug.keystore',
  );
  if (!fs.existsSync(projectKeystore)) return null;
  const sha1 = debugKeystoreSha1(projectKeystore);
  return sha1
    ? { label: 'android/app/debug.keystore (expo run:android)', sha1 }
    : null;
}

/** Release keystores EAS holds for this project, one per package name. */
async function easCertificates() {
  const statePath = path.join(os.homedir(), '.expo', 'state.json');
  if (!fs.existsSync(statePath)) {
    console.error('  (--eas: not logged in — run `eas login`)');
    return [];
  }
  let sessionSecret;
  try {
    sessionSecret = JSON.parse(fs.readFileSync(statePath, 'utf8')).auth
      ?.sessionSecret;
  } catch {
    sessionSecret = null;
  }
  if (!sessionSecret) {
    console.error('  (--eas: no Expo session — run `eas login`)');
    return [];
  }

  const appConfig = spawnSync(
    'npx',
    ['--no-install', 'expo', 'config', '--type', 'public', '--json'],
    { encoding: 'utf8', cwd: repoRoot },
  );
  let projectId;
  try {
    projectId = JSON.parse(appConfig.stdout).extra?.eas?.projectId;
  } catch {
    projectId = null;
  }
  if (!projectId) {
    console.error('  (--eas: could not resolve extra.eas.projectId)');
    return [];
  }

  const query = `query($appId: String!) {
    app { byId(appId: $appId) {
      androidAppCredentials {
        applicationIdentifier
        androidAppBuildCredentialsList {
          isDefault
          androidKeystore { keyAlias sha1CertificateFingerprint }
        }
      }
    } }
  }`;

  let payload;
  try {
    const response = await fetch('https://api.expo.dev/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'expo-session': sessionSecret,
      },
      body: JSON.stringify({ query, variables: { appId: projectId } }),
    });
    payload = await response.json();
  } catch (error) {
    console.error(`  (--eas: request failed — ${error.message})`);
    return [];
  }
  if (payload.errors?.length) {
    console.error(`  (--eas: ${payload.errors[0].message})`);
    return [];
  }

  const found = [];
  for (const credentials of payload.data?.app?.byId?.androidAppCredentials ??
    []) {
    for (const build of credentials.androidAppBuildCredentialsList ?? []) {
      const sha1 = build.androidKeystore?.sha1CertificateFingerprint;
      if (!sha1) continue;
      found.push({
        label: `EAS release keystore — ${credentials.applicationIdentifier}`,
        sha1: normalise(sha1),
      });
    }
  }
  if (!found.length) console.error('  (--eas: no Android keystores on EAS)');
  return found;
}

/** Certificates the local machine can prove: the debug key, plus any APKs. */
async function localCertificates() {
  const found = [];

  const projectDebug = projectDebugCertificate();
  if (projectDebug) found.push(projectDebug);

  for (const apk of process.argv.slice(2).filter((a) => a.endsWith('.apk'))) {
    const sha1 = keytoolSha1(['-printcert', '-jarfile', path.resolve(apk)]);
    if (sha1) found.push({ label: `apk ${path.basename(apk)}`, sha1 });
  }

  const easFlag = process.argv.indexOf('--eas');
  if (easFlag !== -1) {
    const value = process.argv[easFlag + 1];
    if (value && !value.startsWith('-') && !value.endsWith('.apk')) {
      found.push({
        label: 'EAS release keystore (--eas)',
        sha1: normalise(value),
      });
    } else {
      found.push(...(await easCertificates()));
    }
  }

  return found;
}

/** Every Android app the local google-services files point at. */
function knownAndroidApps() {
  if (!fs.existsSync(credentialsDir)) return [];
  const apps = [];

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

    const projectId = parsed.project_info?.project_id;
    for (const client of parsed.client ?? []) {
      const appId = client.client_info?.mobilesdk_app_id;
      const pkg = client.client_info?.android_client_info?.package_name;
      if (!projectId || !appId || !pkg) continue;
      if (apps.some((a) => a.appId === appId)) continue;
      apps.push({ file, projectId, appId, package: pkg, oauthClients: client });
    }
  }
  return apps;
}

/**
 * Every Android app in every Firebase project this repo ships a config for,
 * with the fingerprints each one actually holds.
 *
 * Enumerated per *project*, not per google-services file: an OAuth client can
 * live in a project whose config this build never bundles. The uat package is
 * exactly that — its Firebase services come from blinkmoney-uat, but the
 * Android client Play Services needs sits in blinkmoney-prod, alongside the
 * webClientId the build presents. Listing only bundled apps hides it.
 *
 * This is also the authoritative fingerprint source. The `oauth_client` array
 * inside a downloaded google-services.json is NOT — Firebase stopped emitting
 * Android entries there, so a correctly registered app still shows
 * `"oauth_client": []`.
 */
function liveAndroidApps(projectIds) {
  const apps = [];
  const registered = [];

  for (const projectId of projectIds) {
    const result = spawnSync(
      'npx',
      [
        '-y',
        'firebase-tools@latest',
        'apps:list',
        'ANDROID',
        '--project',
        projectId,
        '--json',
      ],
      { encoding: 'utf8', cwd: repoRoot },
    );

    let payload;
    try {
      payload = JSON.parse(result.stdout);
    } catch {
      console.error(
        `  (could not list apps in ${projectId} — is \`firebase login\` done?)`,
      );
      continue;
    }
    if (payload.status !== 'success') {
      console.error(`  (${projectId}: ${payload.error ?? 'lookup failed'})`);
      continue;
    }

    for (const app of payload.result ?? []) {
      apps.push({
        file: `${projectId} (live)`,
        projectId,
        appId: app.appId,
        package: app.packageName,
      });
      for (const hash of [
        ...(app.sha1Hashes ?? []),
        ...(app.sha256Hashes ?? []),
      ]) {
        registered.push({
          file: `${projectId} (live)`,
          appId: app.appId,
          package: app.packageName,
          sha1: normalise(hash),
        });
      }
    }
  }
  return { apps, registered };
}

/** Android OAuth clients declared in each google-services file. */
function registeredFromGoogleServices(apps) {
  const registered = [];

  for (const app of apps) {
    const client = app.oauthClients;
    for (const oauth of client.oauth_client ?? []) {
      const hash = oauth.android_info?.certificate_hash;
      if (!hash) continue;
      registered.push({
        file: app.file,
        appId: app.appId,
        package: oauth.android_info?.package_name ?? app.package,
        sha1: normalise(hash),
      });
    }
  }
  return registered;
}

async function main() {
  const offline = process.argv.includes('--offline');
  const local = await localCertificates();
  const bundled = knownAndroidApps();

  console.log(
    offline
      ? '\nRegistered fingerprints (offline — google-services oauth_client only)'
      : '\nRegistered fingerprints (live, from Firebase)',
  );
  const live = offline
    ? null
    : liveAndroidApps([...new Set(bundled.map((a) => a.projectId))]);
  const apps = live ? live.apps : bundled;
  const registered = live
    ? live.registered
    : registeredFromGoogleServices(bundled);
  if (apps.length === 0) {
    console.log(
      '  no google-services.*.json found. The real files are git-ignored —\n' +
        '  this comparison only works on a machine that has them.',
    );
  }
  for (const app of apps) {
    const mine = registered.filter((r) => r.appId === app.appId);
    console.log(`  ${app.package}  (${app.projectId})`);
    if (mine.length === 0) console.log('    no fingerprints registered');
    for (const entry of mine) console.log(`    ${pretty(entry.sha1)}`);
  }

  console.log('\nCertificates this project signs with');
  if (local.length === 0) {
    console.log(
      '  none found — run `expo prebuild`, pass an .apk path, or use --eas',
    );
  }
  for (const cert of local) {
    const matches = registered.filter((r) => r.sha1 === cert.sha1);
    const status = matches.length
      ? `registered in ${[...new Set(matches.map((m) => `${m.package} → ${m.file}`))].join(', ')}`
      : offline
        ? 'not in any oauth_client — inconclusive offline, re-run without --offline'
        : 'NOT REGISTERED anywhere — Google Sign-In fails with DEVELOPER_ERROR';
    console.log(`  ${pretty(cert.sha1)}`);
    console.log(`    ${cert.label}`);
    console.log(`    ${status}`);
  }

  console.log(
    '\nA fingerprint alone is not enough: Play Services resolves the Android\n' +
      'OAuth client inside the project that owns the webClientId the build\n' +
      'presents. A package whose SHA lives in one Firebase project while the\n' +
      'build asks for another project\u2019s webClientId still gets\n' +
      'DEVELOPER_ERROR — see config/services/SecretsService.ts for the pairing.\n' +
      'Add fingerprints with `npm run android:sha:register`, or Firebase\n' +
      'console \u2192 Project settings \u2192 your Android app \u2192 Add fingerprint.\n' +
      'Play Store installs are re-signed: register the Play App Signing\n' +
      'certificate too (Play Console \u2192 Test and release \u2192 App integrity).',
  );
}

main();
