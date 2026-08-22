import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Meta must be configured but receive ZERO events.
 *
 * These assertions read source rather than executing it, deliberately. The
 * boundary is a property of how the app is *wired* — which provider is in the
 * fan-out array, which native flags the config emits — and two of the three
 * paths Meta can receive events through (native auto-init, native auto-logging)
 * never run any JavaScript at all, so no runtime spy could observe them. This
 * test suite also runs in a plain Node environment with no React Native
 * transform, per `vitest.config.mts`.
 *
 * A runtime test would additionally need the fbsdk native module present, which
 * would make the guard silently vacuous in CI — the exact failure mode this is
 * meant to prevent.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');

/** Strip comments so prose about Meta cannot satisfy or break an assertion. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

describe('Meta receives zero events from the app', () => {
  it('is not registered in the analytics fan-out', () => {
    const code = stripComments(read('analytics/analytics.ts'));

    const providers = code.match(/const providers\s*=\s*\[([^\]]*)\]/);
    expect(providers, 'could not find the providers array').not.toBeNull();
    expect(providers![1]).not.toMatch(/meta/i);

    // `logScreenView` fans out over `providers` without consulting the
    // Firebase-only routing, so a Meta entry there would turn every navigation
    // into a Meta app event.
    expect(code).not.toMatch(/metaProvider/);
  });

  it('has the module-level kill switch off', () => {
    const code = read('analytics/tools/meta/meta.analytics.ts');
    expect(code).toMatch(/const META_EVENTS_ENABLED\s*=\s*false/);

    // Both log paths must consult it before doing anything.
    const stripped = stripComments(code);
    expect(stripped).toMatch(
      /export function logMetaAnalyticsEvent[\s\S]{0,220}?if \(!META_EVENTS_ENABLED\) return;/,
    );
    expect(stripped).toMatch(
      /export function setMetaAnalyticsUserId[\s\S]{0,220}?if \(!META_EVENTS_ENABLED\) return;/,
    );
  });

  it('does not re-enable native auto-logging at runtime', () => {
    const code = stripComments(read('analytics/tools/meta/meta.analytics.ts'));
    // This line used to be `true`, silently overriding the manifest.
    expect(code).toMatch(/setAutoLogAppEventsEnabled\(false\)/);
    expect(code).not.toMatch(/setAutoLogAppEventsEnabled\(true\)/);
    expect(code).toMatch(/setAdvertiserIDCollectionEnabled\(false\)/);
    expect(code).not.toMatch(/setAdvertiserIDCollectionEnabled\(true\)/);
  });

  it('ships the native flags off, so nothing fires before JS runs', () => {
    const code = stripComments(read('app.config.ts'));
    // The FacebookInitProvider ContentProvider starts the SDK ahead of the
    // bundle; with these true it logs install/activate with no app code.
    expect(code).toMatch(/autoLogAppEventsEnabled:\s*false/);
    expect(code).toMatch(/isAutoInitEnabled:\s*false/);
    expect(code).toMatch(/advertiserIDCollectionEnabled:\s*false/);
  });

  it('keeps the anonymous-id path, which is config and not an event', () => {
    // Meta stays configured so it can be switched back on deliberately, and
    // the backend still matches installs on this id.
    const code = read('analytics/tools/meta/meta.analytics.ts');
    expect(code).toMatch(/export async function getMetaAnonymousId/);
  });

  it('has no alias that would rename a PAN past Meta keyword filters', () => {
    const code = stripComments(read('analytics/tools/meta/meta.mapper.ts'));
    expect(code).not.toMatch(/panNumber\s*:/);
    expect(code).not.toMatch(/idv_value/);
  });

  it('is imported by nothing except its own module and device attribution', () => {
    // `getMetaAnonymousId` is a legitimate importer; a screen or query hook
    // reaching for the Meta logger is not.
    const importers = [
      'analytics/analytics.ts',
      'api/queries/wealth/useWealthQueries.ts',
      'api/queries/user/useUsersQueries.ts',
      'api/queries/auth/useVerifyOtp.ts',
      'api/queries/auth/useRequestOtp.ts',
      'api/queries/consents/useConsentsQueries.ts',
    ];
    for (const file of importers) {
      // Comments stripped: these files document *why* Meta is unwired, and
      // that prose must not read as an import.
      const imports = stripComments(read(file))
        .split('\n')
        .filter((line) => line.includes('import') || line.includes('require('))
        .join('\n');
      expect(imports, `${file} must not import the Meta module`).not.toMatch(
        /tools\/meta/,
      );
    }
  });
});
