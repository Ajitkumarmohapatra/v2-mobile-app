import { DomainEventName } from '@/analytics/domain-events';
import { CONVERSION_EVENT_NAMES } from '@/analytics/events';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Guards the one rule that cannot be enforced by the type system: the app's
 * copy of the backend's event names must stay byte-identical to the backend's
 * own enum.
 *
 * When core-server is checked out beside this repo the test compares against
 * the real file. In CI, where it usually is not, the structural checks below
 * still run — they are what catch the mistake that actually happened (a name
 * typed as the enum KEY when the wire value differs).
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const BACKEND_ENUM = resolve(
  HERE,
  '../../../core-server/src/events/event-name.enum.ts',
);

function parseBackendEnum(source: string): Map<string, string> {
  const body = source.split('export enum EventName {')[1]?.split(/\n}/)[0];
  if (!body) throw new Error('Could not locate `export enum EventName` body');

  const members = new Map<string, string>();
  for (const match of body.matchAll(/^\s*([A-Z0-9_]+)\s*=\s*'([^']+)'/gm)) {
    members.set(match[1]!, match[2]!);
  }
  return members;
}

describe('DomainEventName mirrors the backend enum', () => {
  const hasBackend = existsSync(BACKEND_ENUM);

  it.runIf(hasBackend)('has the same members with the same values', () => {
    const backend = parseBackendEnum(readFileSync(BACKEND_ENUM, 'utf8'));
    const local = new Map(Object.entries(DomainEventName));

    const missingLocally = [...backend.keys()].filter((k) => !local.has(k));
    const extraLocally = [...local.keys()].filter((k) => !backend.has(k));

    expect(
      missingLocally,
      'backend events absent from analytics/domain-events.ts — copy them across verbatim',
    ).toEqual([]);
    expect(
      extraLocally,
      'events in analytics/domain-events.ts that the backend no longer emits',
    ).toEqual([]);

    const drifted = [...backend.entries()]
      .filter(([key, value]) => local.get(key) !== value)
      .map(
        ([key, value]) =>
          `${key}: expected '${value}', got '${local.get(key)}'`,
      );

    expect(drifted, 'wire values differ from the backend').toEqual([]);
  });

  it.skipIf(hasBackend)('skips the file comparison without core-server', () => {
    expect(hasBackend).toBe(false);
  });

  it('exposes every member as a non-empty string', () => {
    for (const [key, value] of Object.entries(DomainEventName)) {
      expect(typeof value, `${key} must be a string`).toBe('string');
      expect(value.length, `${key} must not be empty`).toBeGreaterThan(0);
    }
  });
});

describe('CONVERSION_EVENT_NAMES', () => {
  const wireNames = new Set<string>(Object.values(DomainEventName));

  it('contains only real backend wire names', () => {
    // The regression this exists for: 'LEAD_CREATED' is the enum KEY, while the
    // name on the wire is 'lead.created'. A hand-typed key silently never
    // matches the backend's event.
    const notWireNames = CONVERSION_EVENT_NAMES.filter(
      (name) => !wireNames.has(name),
    );
    expect(notWireNames).toEqual([]);
  });

  it('carries the wire value, not the key, where the two differ', () => {
    expect(CONVERSION_EVENT_NAMES).toContain('lead.created');
    expect(CONVERSION_EVENT_NAMES).toContain('onboarding.mobile_verified');
    expect(CONVERSION_EVENT_NAMES).toContain('bank_account.verified');

    expect(CONVERSION_EVENT_NAMES).not.toContain('LEAD_CREATED');
    expect(CONVERSION_EVENT_NAMES).not.toContain('ONBOARDING_MOBILE_VERIFIED');
    expect(CONVERSION_EVENT_NAMES).not.toContain('BANK_ACCOUNT_VERIFIED');
  });

  it('no longer references the phantom PAN event', () => {
    // 'USER_PAN_VERIFICATION_COMPLETED' was never a backend event; the real one
    // is USER_PAN_VERIFIED.
    expect(CONVERSION_EVENT_NAMES).not.toContain(
      'USER_PAN_VERIFICATION_COMPLETED',
    );
    expect(CONVERSION_EVENT_NAMES).toContain('USER_PAN_VERIFIED');
  });

  it('has no duplicates', () => {
    expect(new Set(CONVERSION_EVENT_NAMES).size).toBe(
      CONVERSION_EVENT_NAMES.length,
    );
  });
});
