#!/usr/bin/env node
/* global __dirname */
'use strict';

/**
 * Register a signing certificate fingerprint with the Firebase Android apps,
 * which is what creates the matching Android OAuth client in the Cloud project.
 *
 *   node scripts/register-android-sha.cjs --sha <fingerprint> [options]
 *
 *   --sha <fingerprint>   SHA-1 or SHA-256, with or without colons. Repeatable.
 *   --project <id>        Firebase project (default: blinkmoney-prod, the one
 *                         that owns every OAuth client this app uses).
 *   --package <name>      Only touch this package. Default: every Android app.
 *   --write-config        Re-download google-services.json for each app into
 *                         credentials/firebase/ afterwards.
 *   --dry-run             Print the plan, change nothing.
 *
 * Google Sign-In here goes through the legacy GoogleSignInClient with
 * `requestIdToken`, which only issues a token when an Android OAuth client
 * matches the calling app's **package + signing SHA-1**. Each way of building
 * signs differently — `expo run:android` with ~/.android/debug.keystore, EAS
 * with the project's release keystore, Play with its own re-signing
 * certificate — so each fingerprint needs registering, per package.
 *
 * Additive only: it never removes a fingerprint, and skips ones already there.
 * Requires an authenticated `firebase login` with access to the project.
 */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

/**
 * Works whether the script sits in the repo or was piped somewhere else (e.g.
 * `git show <branch>:scripts/... > /tmp/...` to run it without switching
 * branches). Falls back to the directory the command was run from.
 */
function resolveRepoRoot() {
  const fromScript = path.resolve(__dirname, '..');
  return fs.existsSync(path.join(fromScript, 'package.json'))
    ? fromScript
    : process.cwd();
}

const repoRoot = resolveRepoRoot();
const DEFAULT_PROJECT = 'blinkmoney-prod';

function parseArgs(argv) {
  const shas = [];
  const options = {
    project: DEFAULT_PROJECT,
    packages: [],
    write: false,
    dry: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--sha') shas.push(argv[(i += 1)]);
    else if (arg === '--project') options.project = argv[(i += 1)];
    else if (arg === '--package') options.packages.push(argv[(i += 1)]);
    else if (arg === '--write-config') options.write = true;
    else if (arg === '--dry-run') options.dry = true;
    else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return { shas, options };
}

/** Colon-free uppercase hex, for comparing fingerprints from any source. */
const canonical = (value) =>
  String(value)
    .replace(/[^0-9a-fA-F]/g, '')
    .toUpperCase();
const colonised = (hex) => (hex.match(/../g) ?? []).join(':');

/**
 * The repo already reaches for firebase-tools through npx (see
 * `deploy:hosting`), so a global install is optional.
 */
function firebaseCommand() {
  const found = spawnSync('which', ['firebase'], { stdio: 'ignore' });
  return found.status === 0
    ? ['firebase', []]
    : ['npx', ['-y', 'firebase-tools@latest']];
}

const [bin, prefix] = firebaseCommand();

function firebase(args, { json = true } = {}) {
  const full = [
    ...prefix,
    ...args,
    '--non-interactive',
    ...(json ? ['--json'] : []),
  ];
  const result = spawnSync(bin, full, { encoding: 'utf8' });
  if (result.error) {
    console.error(`Could not run ${bin}: ${result.error.message}`);
    process.exit(1);
  }
  const stdout = result.stdout ?? '';
  if (!json)
    return { ok: result.status === 0, raw: stdout + (result.stderr ?? '') };

  try {
    const parsed = JSON.parse(stdout);
    return { ok: parsed.status === 'success', parsed, raw: stdout };
  } catch {
    return { ok: false, parsed: null, raw: stdout + (result.stderr ?? '') };
  }
}

function fail(message, detail) {
  console.error(`\n${message}`);
  if (detail) console.error(detail.trim().split('\n').slice(0, 8).join('\n'));
  process.exit(1);
}

const { shas, options } = parseArgs(process.argv.slice(2));

if (shas.length === 0) {
  console.error(
    'Nothing to register. Pass at least one --sha.\n\n' +
      'Get the EAS release fingerprint with:\n' +
      '  eas credentials --platform android   → Keystore → SHA1 Fingerprint\n' +
      'and the local debug one with:\n' +
      '  keytool -list -v -keystore ~/.android/debug.keystore \\\n' +
      '    -alias androiddebugkey -storepass android -keypass android',
  );
  process.exit(2);
}

for (const sha of shas) {
  const hex = canonical(sha);
  if (hex.length !== 40 && hex.length !== 64) {
    fail(
      `"${sha}" is not a SHA-1 or SHA-256 fingerprint ` +
        `(${hex.length} hex characters, expected 40 or 64).`,
    );
  }
}

console.log(`Project: ${options.project}`);

const apps = firebase(['apps:list', 'ANDROID', '--project', options.project]);
if (!apps.ok) {
  fail(
    'Could not list Android apps. Is `firebase login` current, and does the ' +
      'account have access to this project?',
    apps.raw,
  );
}

const androidApps = (apps.parsed?.result ?? [])
  .filter(
    (app) =>
      !options.packages.length || options.packages.includes(app.packageName),
  )
  .map((app) => ({
    appId: app.appId,
    packageName: app.packageName ?? '(unknown package)',
  }));

if (androidApps.length === 0) {
  fail('No Android apps matched. Check --project and --package.');
}

let added = 0;
let skipped = 0;

for (const app of androidApps) {
  console.log(`\n${app.packageName}  (${app.appId})`);

  const listed = firebase([
    'apps:android:sha:list',
    app.appId,
    '--project',
    options.project,
  ]);
  if (!listed.ok) {
    fail(
      `Could not read existing fingerprints for ${app.packageName}.`,
      listed.raw,
    );
  }

  const existing = new Set(
    (listed.parsed?.result ?? [])
      .map((entry) => canonical(entry.shaHash ?? entry.sha_hash ?? ''))
      .filter(Boolean),
  );
  for (const hex of existing) console.log(`  have    ${colonised(hex)}`);

  for (const sha of shas) {
    const hex = canonical(sha);
    if (existing.has(hex)) {
      console.log(`  skip    ${colonised(hex)} (already registered)`);
      skipped += 1;
      continue;
    }
    if (options.dry) {
      console.log(`  would add ${colonised(hex)}`);
      continue;
    }

    const created = firebase([
      'apps:android:sha:create',
      app.appId,
      colonised(hex),
      '--project',
      options.project,
    ]);
    if (!created.ok) {
      fail(
        `Failed to add ${colonised(hex)} to ${app.packageName}.`,
        created.raw,
      );
    }
    console.log(`  ADDED   ${colonised(hex)}`);
    added += 1;
  }

  if (options.write && !options.dry) {
    // The file records the OAuth clients as they were at download time, so it
    // has to be refreshed for `npm run android:signing` to stay truthful.
    const target = path.join(
      repoRoot,
      'credentials',
      'firebase',
      `google-services.${app.packageName}.json`,
    );
    const written = firebase(
      [
        'apps:sdkconfig',
        'ANDROID',
        app.appId,
        '--project',
        options.project,
        '--out',
        target,
      ],
      { json: false },
    );
    console.log(
      written.ok
        ? `  wrote   ${path.relative(repoRoot, target)}`
        : '  (sdkconfig download failed)',
    );
  }
}

console.log(
  options.dry
    ? '\nDry run — nothing changed.'
    : `\nDone: ${added} added, ${skipped} already present.` +
        (added > 0
          ? '\nGoogle takes five minutes to a few hours to apply new clients.' +
            '\nRe-download google-services.json (or re-run with --write-config),' +
            '\nthen verify with `npm run android:signing`.'
          : ''),
);
