/* global __dirname */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

// Native storage is the only platform dependency; exercise the real store and policies.
const loaded = new Map();
function load(relative) {
  const filename = path.resolve(__dirname, '..', relative);
  if (loaded.has(filename)) return loaded.get(filename);
  const module = { exports: {} };
  loaded.set(filename, module.exports);
  const source = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const resolve = (id) => {
    if (id === '@/store/persistence')
      return { getItem: () => null, setItem() {}, removeItem() {} };
    if (id.startsWith('@/')) return load(`${id.slice(2)}.ts`);
    return require(id);
  };
  new Function('require', 'module', 'exports', source)(
    resolve,
    module,
    module.exports,
  );
  loaded.set(filename, module.exports);
  return module.exports;
}

const bank = load('store/wealth/wealth.bank-fetch.store.ts');
const status = load('lib/wealth/bank-fetch-status.ts');
const start = 1_800_000_000_000;
const session = {
  ownerUserId: 'user-a',
  ownerGeneration: 1,
  baselineBankAccountIds: [],
  transactionId: 'attempt-a',
  startedAt: start,
  returnedAt: null,
  verificationLink: 'https://example.com/verify',
  expiresAt: new Date(start + 900_000).toISOString(),
};

test('a provider expiry of fifteen minutes cannot extend the four-minute fetch window', () => {
  assert.equal(bank.isBankFetchSessionActive(session, start + 239_999), true);
  assert.equal(bank.isBankFetchSessionActive(session, start + 240_000), false);
});
test('a missing or malformed provider expiry still stops at four minutes', () => {
  for (const expiresAt of [null, 'invalid']) {
    assert.equal(
      bank.isBankFetchSessionActive({ ...session, expiresAt }, start + 240_000),
      false,
    );
  }
});
test('an earlier provider expiry ends the attempt early', () => {
  const short = {
    ...session,
    expiresAt: new Date(start + 60_000).toISOString(),
  };
  assert.equal(bank.isBankFetchSessionActive(short, start + 60_000), false);
});
test('an undated restored attempt cannot poll forever', () => {
  assert.equal(
    bank.isBankFetchSessionActive({ ...session, startedAt: null }, start),
    false,
  );
});
test('returning from UPI does not create a second paid attempt while the first is live', () => {
  assert.equal(
    bank.canReopenBankFetchLink(
      { ...session, returnedAt: start + 15_000 },
      start + 30_000,
    ),
    true,
  );
});
test('only the focused owner polls an unsettled attempt', () => {
  const state = {
    enabled: true,
    hydrated: true,
    sessionActive: true,
    transactionId: 'a',
    settledTransactionId: null,
  };
  assert.equal(status.shouldPollBankFetchStatus(state), true);
  assert.equal(
    status.shouldPollBankFetchStatus({ ...state, enabled: false }),
    false,
  );
  assert.equal(
    status.shouldPollBankFetchStatus({ ...state, settledTransactionId: 'a' }),
    false,
  );
});
test('a stale transaction cannot settle a fresh retry', () => {
  assert.equal(
    status.canAdoptBankFetchTransaction({
      candidateTransactionId: 'old',
      sessionStartedAt: start,
      sessionConfirmed: false,
      isSettled: () => false,
      now: start + 3000,
    }),
    false,
  );
  assert.equal(
    status.canAdoptBankFetchTransaction({
      candidateTransactionId: 'old',
      sessionStartedAt: start,
      sessionConfirmed: true,
      isSettled: () => true,
      now: start + 60_000,
    }),
    false,
  );
});

test('RPD success keeps the original deadline and baseline while the bank row catches up', () => {
  const store = bank.useWealthBankFetchStore.getState();
  store.setBankFetchSession(session);
  store.markBankFetchCompleted('attempt-a');
  store.resetBankFetchSession();
  const state = bank.useWealthBankFetchStore.getState();
  assert.equal(state.session.transactionId, null);
  assert.equal(state.lastCompletion.startedAt, start);
  assert.deepEqual(state.lastCompletion.baselineBankAccountIds, []);
  assert.equal(state.lastCompletion.ownerUserId, 'user-a');
  assert.equal(bank.readBankFetchReconciliationBaseline('user-b'), null);
  store.clearBankFetchCompletion();
});

const selection = load('lib/wealth/sip-bank-selection-state.ts');
test('a failed bank list read never becomes an empty account list', () => {
  assert.equal(
    selection.resolveBankSelectState({
      screenLoading: false,
      orderUnreadable: false,
      orderTerminal: false,
      lockedBankMissing: false,
      accountsUnreadable: true,
      listEmpty: true,
    }),
    'accounts_unreadable',
  );
});
test('a missing mandate bank blocks continuing with a different account', () => {
  const missing = selection.resolveLockedBankMissing({
    mandateApproved: true,
    orderLoaded: true,
    accountsLoaded: true,
    lockedBankId: 'locked',
    accountIds: ['another'],
  });
  assert.equal(missing, true);
  assert.equal(
    selection.isBankSelectionBlocked({
      orderTerminal: false,
      lockedBankMissing: missing,
    }),
    true,
  );
});
test('an unloaded account list does not claim the mandate bank is missing', () => {
  assert.equal(
    selection.resolveLockedBankMissing({
      mandateApproved: true,
      orderLoaded: true,
      accountsLoaded: false,
      lockedBankId: 'locked',
      accountIds: [],
    }),
    false,
  );
});
