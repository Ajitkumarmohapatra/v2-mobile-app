import { TransactionTone } from '@/api/types/wealth';
import {
  transactionStatusLabel,
  transactionTone,
} from '@/lib/wealth/transaction-display';
import { describe, expect, it } from 'vitest';

/**
 * The status chip's colour, which is the one thing on the History row a user
 * reads before anything else.
 *
 * The rule is three-way and fixed by product: money that stopped is an error,
 * money in motion is a warning, money that landed is a success. It has to hold
 * against a backend that tones `cancelled` and every mid-flight status `info`,
 * and against a legacy payload that publishes no tone at all.
 */
describe('transactionTone', () => {
  it('paints a cancelled or failed status as an error, over the backend tone', () => {
    expect(transactionTone('info', 'cancelled')).toBe(TransactionTone.ERROR);
    expect(transactionTone(null, 'cancelled')).toBe(TransactionTone.ERROR);
    expect(transactionTone('error', 'failed')).toBe(TransactionTone.ERROR);
    expect(transactionTone(null, 'reversed')).toBe(TransactionTone.ERROR);
  });

  it('paints a settled status as a success', () => {
    expect(transactionTone(null, 'successful')).toBe(TransactionTone.SUCCESS);
    expect(transactionTone(null, 'invested')).toBe(TransactionTone.SUCCESS);
    expect(transactionTone('info', 'completed')).toBe(TransactionTone.SUCCESS);
  });

  it('paints anything still in flight as a warning', () => {
    expect(transactionTone('info', 'processing')).toBe(TransactionTone.WARNING);
    expect(transactionTone('info', 'submitted')).toBe(TransactionTone.WARNING);
    expect(transactionTone('info', 'payment_received')).toBe(
      TransactionTone.WARNING,
    );
    // The provider sends the same state in whatever casing and separator it
    // feels like; the chip cannot change colour because of punctuation.
    expect(transactionTone(null, 'Payment Received')).toBe(
      TransactionTone.WARNING,
    );
    expect(transactionTone(null, 'IN-PROCESS')).toBe(TransactionTone.WARNING);
  });

  it('keeps the backend tone for a status it has never heard of', () => {
    expect(transactionTone('info', 'awaiting_registrar')).toBe(
      TransactionTone.INFO,
    );
    expect(transactionTone(null, 'awaiting_registrar')).toBeNull();
    expect(transactionTone(null, null)).toBeNull();
  });
});

describe('transactionStatusLabel', () => {
  it('prints the backend copy when there is any', () => {
    expect(transactionStatusLabel('In process', 'processing')).toBe(
      'In process',
    );
  });

  it('names a legacy status rather than printing its raw token', () => {
    expect(transactionStatusLabel(null, 'payment_received')).toBe('Confirmed');
    expect(transactionStatusLabel(null, 'cancelled')).toBe('Cancelled');
    expect(transactionStatusLabel(null, 'awaiting_registrar')).toBe(
      'Awaiting Registrar',
    );
  });
});
