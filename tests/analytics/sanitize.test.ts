import {
  isSensitiveKey,
  sanitizeAnalyticsParams,
  templatizeScreenPath,
} from '@/analytics/sanitize';
import { describe, expect, it } from 'vitest';

describe('sanitizeAnalyticsParams', () => {
  it('drops sensitive keys whatever their casing or separators', () => {
    const out = sanitizeAnalyticsParams({
      panNumber: 'ABCDE1234F',
      pan_number: 'ABCDE1234F',
      PANNUMBER: 'ABCDE1234F',
      aadhaarNumber: '123412341234',
      accountNumber: '000123456789',
      // The exact shape that defeated the backend's exact-key filter.
      payerAccountNumber: '000123456789',
      payer_account_number: '000123456789',
      payerIfsc: 'HDFC0001234',
      payerVpa: 'someone@okhdfc',
      otp: '123456',
      accessToken: 'ey.jwt.token',
      dateOfBirth: '1990-01-01',
      firstName: 'Priya',
      houseNo: '42B',
      latitude: 12.97,
      signature: 'https://example.test/sig.png',
      flow: 'signup',
    });

    expect(out).toEqual({ flow: 'signup' });
  });

  it('keeps the boolean and count shapes the funnels rely on', () => {
    const params = {
      has_email: true,
      has_pan: false,
      otp_length: 6,
      pan_status: 'VERIFIED',
      pan_code: 'OK',
      is_email: true,
      has_referral: true,
      dob_status: 'VERIFIED',
      bank_status: 'VERIFIED',
    };
    expect(sanitizeAnalyticsParams(params)).toEqual(params);
  });

  it('drops a PAN-shaped value even under an innocent key', () => {
    // The key can always be renamed; the value shape cannot.
    expect(sanitizeAnalyticsParams({ reference: 'ABCDE1234F' })).toEqual({});
    expect(sanitizeAnalyticsParams({ code: '9876543210' })).toEqual({});
    expect(sanitizeAnalyticsParams({ tracking: '1234 5678 9012' })).toEqual({});
  });

  it('keeps ordinary values that merely look numeric', () => {
    const out = sanitizeAnalyticsParams({
      funds_count: 12,
      amount: 5000,
      status: 'ORDER_PLACED',
      reason_code: 'USER_CANCELLED',
    });
    expect(out).toEqual({
      funds_count: 12,
      amount: 5000,
      status: 'ORDER_PLACED',
      reason_code: 'USER_CANCELLED',
    });
  });

  it('caps long strings so a payload cannot ride out inside one', () => {
    const out = sanitizeAnalyticsParams({ detail: 'x'.repeat(5000) });
    expect(String(out.detail)).toHaveLength(300);
  });

  it('never throws on an empty payload', () => {
    expect(sanitizeAnalyticsParams({})).toEqual({});
  });
});

describe('isSensitiveKey', () => {
  it.each([
    'pan',
    'panNumber',
    'aadhaar',
    'payerAccountNumber',
    'ifscCode',
    'otp',
    'refreshToken',
    'mobileNumber',
    'emailAddress',
  ])('treats %s as sensitive', (key) => {
    expect(isSensitiveKey(key)).toBe(true);
  });

  it.each(['has_pan', 'otp_length', 'pan_status', 'is_email', 'funds_count'])(
    'treats %s as safe',
    (key) => {
      expect(isSensitiveKey(key)).toBe(false);
    },
  );

  it('does not over-match innocent words containing a sensitive token', () => {
    expect(isSensitiveKey('panel_id')).toBe(false);
    expect(isSensitiveKey('company')).toBe(false);
  });
});

describe('templatizeScreenPath', () => {
  it('replaces resolved route params with a placeholder', () => {
    expect(templatizeScreenPath('/wealth/sip/SIP12345678')).toBe(
      '/wealth/sip/:id',
    );
    expect(templatizeScreenPath('/wealth/transactions/TXN00099')).toBe(
      '/wealth/transactions/:id',
    );
    expect(templatizeScreenPath('/wealth/funds/INF204K01XI3')).toBe(
      '/wealth/funds/:id',
    );
  });

  it('leaves ordinary route words alone', () => {
    expect(templatizeScreenPath('/wealth/sip/cancel/reason')).toBe(
      '/wealth/sip/cancel/reason',
    );
    expect(templatizeScreenPath('/profile/about')).toBe('/profile/about');
    expect(templatizeScreenPath('/')).toBe('/');
  });

  it('leaves an already-templated segment as it is', () => {
    expect(templatizeScreenPath('/wealth/sip/[sipId]')).toBe(
      '/wealth/sip/[sipId]',
    );
  });

  it('handles uuids', () => {
    expect(
      templatizeScreenPath('/x/123e4567-e89b-12d3-a456-426614174000'),
    ).toBe('/x/:id');
  });
});
