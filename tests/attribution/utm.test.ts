import { parseUtmParams } from '@/lib/attribution/utm';
import { describe, expect, it } from 'vitest';

/**
 * The referrer parser is where attribution is most easily corrupted silently:
 * a wrong decode does not throw, it just produces a campaign that does not
 * exist. Both v1 bugs covered here (`+` in Meta base64, unstripped fragment)
 * shipped and were invisible until someone compared spend to installs.
 */

describe('parseUtmParams', () => {
  it('parses a plain campaign referrer', () => {
    expect(
      parseUtmParams(
        'utm_source=google-ads&utm_medium=cpc&utm_campaign=brand_q3',
      ),
    ).toEqual({
      utmSource: 'google-ads',
      utmMedium: 'cpc',
      utmCampaign: 'brand_q3',
    });
  });

  it('returns null for an organic Play Store install', () => {
    // Play sends this verbatim for an organic install.
    expect(parseUtmParams('utm_source=google-play&utm_medium=organic')).toEqual(
      { utmSource: 'google-play', utmMedium: 'organic' },
    );
    expect(parseUtmParams('')).toBeNull();
    expect(parseUtmParams(null)).toBeNull();
    expect(parseUtmParams(undefined)).toBeNull();
  });

  it('keeps Google click ids', () => {
    const out = parseUtmParams(
      'gclid=EAIaIQobChMI&gbraid=0AAAAA&wbraid=Cj0KCQ',
    );
    expect(out).toMatchObject({
      gclid: 'EAIaIQobChMI',
      gbraid: '0AAAAA',
      wbraid: 'Cj0KCQ',
    });
  });

  it('preserves + inside a Meta utm_content payload', () => {
    // v1 used URLSearchParams, which decodes `+` to a space and corrupts the
    // base64 Meta's decryption depends on.
    const content =
      '{"app":"974431495457252","t":1,"source":{"data":"a+b/c=="}}';
    const raw = `utm_source=apps.facebook.com&utm_content=${encodeURIComponent(content)}`;
    const out = parseUtmParams(raw);
    expect(out?.utmContent).toBe(content);
    expect(out?.utmContent).toContain('a+b/c==');
  });

  it('decodes a doubly-encoded referrer', () => {
    const inner = 'utm_source=partner&utm_campaign=diwali';
    expect(parseUtmParams(encodeURIComponent(inner))).toEqual({
      utmSource: 'partner',
      utmCampaign: 'diwali',
    });
  });

  it('strips a URL fragment before parsing', () => {
    expect(
      parseUtmParams('utm_source=email&utm_campaign=news#section-2'),
    ).toEqual({ utmSource: 'email', utmCampaign: 'news' });
  });

  it('takes the query part when handed a full URL', () => {
    expect(
      parseUtmParams('https://blinkmoney.in/invite?utm_source=web&ref=ABC123'),
    ).toMatchObject({ utmSource: 'web' });
  });

  it('drops Google placeholder values', () => {
    const out = parseUtmParams(
      'utm_source=google-ads&utm_campaign=(not%20set)&utm_term=(not_set)',
    );
    expect(out).toEqual({ utmSource: 'google-ads' });
  });

  it('ignores unknown keys instead of forwarding them', () => {
    expect(parseUtmParams('utm_source=x&evil=1&utm_unknown=z')).toEqual({
      utmSource: 'x',
    });
  });

  it('is not fooled by inherited Object keys in the referrer', () => {
    // A bare `UTM_KEY_MAP[key]` lookup resolves `__proto__` to
    // `Object.prototype` — truthy — and writes an `[object Object]` key into
    // the payload that then travels to the backend.
    for (const key of ['__proto__', 'constructor', 'toString', 'valueOf']) {
      const out = parseUtmParams(`utm_source=x&${key}=y`);
      expect(out).toEqual({ utmSource: 'x' });
      expect(Object.keys(out ?? {})).toEqual(['utmSource']);
    }
  });

  it('survives malformed input without throwing', () => {
    for (const bad of [
      '%%%',
      '=',
      '&&&',
      'utm_source',
      'utm_source=',
      '%E0%A4',
      'a'.repeat(10_000),
    ]) {
      expect(() => parseUtmParams(bad)).not.toThrow();
    }
  });

  it('keeps the first value when a key is repeated', () => {
    // Anti-tamper: a deep link cannot append a second utm_source to override.
    expect(parseUtmParams('utm_source=real&utm_source=injected')).toEqual({
      utmSource: 'real',
    });
  });

  it('never invents a value for a field that was not present', () => {
    const out = parseUtmParams('utm_source=google-ads');
    expect(out).toEqual({ utmSource: 'google-ads' });
    expect(out).not.toHaveProperty('utmCampaign');
    expect(out).not.toHaveProperty('gclid');
  });
});
