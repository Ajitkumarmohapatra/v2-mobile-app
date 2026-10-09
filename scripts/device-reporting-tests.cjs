/* global __dirname */
/* Run: node scripts/device-reporting-tests.cjs
 * Native SDKs and HTTP are mocked; real frontend collection, sync, API
 * interceptor and scheduler code run unchanged. No real account/network writes.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const results = [];
const noop = () => {};
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
function load(file, mocks = {}) {
  const output = ts.transpileModule(
    fs.readFileSync(path.join(root, file), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const m = { exports: {} };
  new Function('require', 'exports', 'module', '__DEV__', output)(
    (name) => {
      if (name in mocks) return mocks[name];
      throw new Error('Unmocked import: ' + name);
    },
    m.exports,
    m,
    false,
  );
  return m.exports;
}
async function test(name, run) {
  try {
    await run();
    results.push({ name, status: 'PASS' });
    console.log('PASS ' + name);
  } catch (error) {
    results.push({ name, status: 'FAIL', error: error.message });
    console.log('FAIL ' + name + ': ' + error.message);
  }
}
const uuid = '12345678-1234-4234-8234-123456789abc';
function supportRuntime(overrides = {}) {
  const device = {
    DeviceType: { PHONE: 1, TABLET: 2, DESKTOP: 3, TV: 4 },
    deviceType: 1,
    brand: 'Google',
    manufacturer: 'Google',
    modelName: 'Pixel 7',
    isDevice: true,
    osName: 'Android',
    osVersion: '14',
    ...overrides.device,
  };
  const mocks = {
    '@/config/env': { getAppVersion: () => '2.1.14' },
    '@react-native-community/netinfo': {
      fetch:
        overrides.fetch ||
        (async () => ({ type: 'cellular', details: { carrier: ' Airtel ' } })),
    },
    'expo-device': device,
    'expo-updates': {
      runtimeVersion: '2.1.14',
      updateId: 'ota-id',
      channel: 'prod',
      ...overrides.updates,
    },
    'react-native': {
      Platform: { OS: overrides.platform || 'android', Version: '14' },
      Dimensions: {
        get: overrides.screen || (() => ({ width: 390, height: 844 })),
      },
      PixelRatio: { get: () => overrides.scale ?? 2.75 },
    },
    './device-info': {
      configBuildNumber: () => '110',
      loadNativeAppInfo: async () =>
        overrides.native || { version: '2.1.14', build: '230' },
    },
    './install-id': {
      getInstallId: () =>
        overrides.installId === undefined ? uuid : overrides.installId,
    },
  };
  return load('lib/device/support-device.ts', mocks).buildSupportDevicePayload;
}
const syncCore = load('lib/device/support-device-sync.ts');
function syncRuntime(overrides = {}) {
  const state = {
    token: 'A',
    clock: 0,
    sent: [],
    errors: [],
    waits: [],
    payload: {
      installId: uuid,
      platform: 'android',
      buildNumber: '230',
      networkType: 'wifi',
    },
  };
  const sync = syncCore.createSupportDeviceSync({
    buildPayload: overrides.build || (async () => state.payload),
    send:
      overrides.send ||
      (async (p) => {
        state.sent.push(p);
      }),
    getActiveAuthToken: () => state.token,
    logFailure: (e) => state.errors.push(e),
    now: () => state.clock,
    sleep:
      overrides.sleep ||
      (async (ms) => {
        state.waits.push(ms);
      }),
  });
  return { state, sync };
}
const attributionCore = load('lib/attribution/device-attribution-core.ts');
function attributionRuntime(overrides = {}) {
  const state = {
    token: 'A',
    clock: 0,
    sent: [],
    errors: [],
    anonReads: 0,
    adReads: 0,
  };
  const reporter = attributionCore.createDeviceAttributionReporter({
    getConsent:
      overrides.consent ||
      (async () => ({ status: 'authorized', isTrackingAllowed: true })),
    getAnonymousId:
      overrides.anon ||
      (async () => {
        state.anonReads++;
        return 'anon';
      }),
    getAdvertisingId:
      overrides.ad ||
      (async () => {
        state.adReads++;
        return 'ad';
      }),
    getActiveAuthToken: () => state.token,
    registerDevice:
      overrides.send ||
      (async (p) => {
        state.sent.push(p);
        return { success: true };
      }),
    logFailure: (e) => state.errors.push(e),
    now: () => state.clock,
  });
  return { state, reporter };
}
const errors = load('api/errors.ts');
function apiRuntime({ queued = false, encrypt } = {}) {
  const state = { token: 'A', wire: [], queue: [], logout: 0 };
  let requestInterceptor, responseFailure;
  const client = {
    defaults: { baseURL: 'https://backend.test', timeout: 30000 },
    interceptors: {
      request: {
        use: (handler) => {
          requestInterceptor = handler;
        },
      },
      response: {
        use: (_, handler) => {
          responseFailure = handler;
        },
      },
    },
    request: async (config) => {
      const resolved = await requestInterceptor({
        ...config,
        headers: new Map(),
      });
      state.wire.push({
        body: resolved.data,
        auth: resolved.headers.get('Authorization'),
      });
      return { data: { success: true }, config: resolved, status: 200 };
    },
  };
  const mocks = {
    '@/analytics/analytics': { logEvent: noop },
    '@/analytics/events': { ANALYTICS_EVENT_NAMES: {} },
    '@/api/client-runtime-headers': { getApiClientHeaders: () => ({}) },
    '@/api/crypto/payload-envelope': {
      isPayloadEncryptionConfigured: () => true,
      encryptJsonBody: encrypt || (async (p) => p),
    },
    '@/api/errors': errors,
    '@/api/request-scheduler': {
      routeKeyFor: () => 'route',
      requestGroupAvailability: noop,
      scheduleRequest: (send) =>
        queued
          ? new Promise((resolve, reject) => {
              state.queue.push(() =>
                Promise.resolve().then(send).then(resolve, reject),
              );
            })
          : send(),
    },
    '@/config/services/ConfigService': {
      CONFIG_KEYS: {},
      ConfigService: { getString: () => '' },
    },
    '@/config/services/SecretsService': {
      SecretsService: { get: () => 'https://backend.test' },
    },
    '@/lib/device/network': { isKnownOffline: () => false },
    '@/lib/observability': {
      forLog: () => '',
      logInfo: noop,
      logWarn: noop,
      recordCrashError: noop,
    },
    '@/store/auth': {
      useAuthStore: {
        getState: () => ({
          token: state.token,
          logout: () => {
            state.logout++;
          },
        }),
      },
      useAuthRequiredStore: { getState: () => ({ setShowAuthDrawer: noop }) },
    },
    axios: { create: () => client },
    'react-native': { Platform: { OS: 'android' } },
  };
  const api = load('api/client.ts', mocks);
  const service = load('api/services/users.service.ts', {
    '@/api/client': api,
  });
  return { state, api, service, fail: (error) => responseFailure(error) };
}
(async () => {
  for (const platform of ['android', 'ios', 'web'])
    await test(platform + ' support collection and native build', async () => {
      const p = await supportRuntime({ platform })();
      assert.equal(p.platform, platform);
      assert.equal(p.buildNumber, '230');
      assert.equal(p.appVersion, '2.1.14');
      assert.equal(p.installId, uuid);
      for (const key of ['anonId', 'advertisingId', 'attStatus'])
        assert.ok(!(key in p));
    });
  await test('simulator false is preserved', async () =>
    assert.equal(
      (await supportRuntime({ device: { isDevice: false } })())
        .isPhysicalDevice,
      false,
    ));
  await test('Wi-Fi does not send stale carrier', async () => {
    const p = await supportRuntime({
      fetch: async () => ({ type: 'wifi', details: { carrier: 'Airtel' } }),
    })();
    assert.ok(!('carrier' in p));
  });
  await test('cellular without details is tolerated', async () =>
    assert.ok(
      !(
        'carrier' in
        (await supportRuntime({
          fetch: async () => ({ type: 'cellular', details: null }),
        })())
      ),
    ));
  await test('network native rejection does not reject payload', async () => {
    const p = await supportRuntime({
      fetch: async () => {
        throw Error('missing network native module');
      },
    })();
    assert.equal(p.installId, uuid);
    assert.ok(!('networkType' in p));
  });
  await test('screen native rejection does not reject payload', async () => {
    const p = await supportRuntime({
      screen: () => {
        throw Error('screen read failed');
      },
    })();
    assert.ok(!('screenWidth' in p));
  });
  await test('unknown/blank hardware fields omitted', async () => {
    const p = await supportRuntime({
      device: {
        brand: 'unknown',
        manufacturer: ' ',
        modelName: null,
        deviceType: 0,
      },
    })();
    for (const key of [
      'deviceBrand',
      'deviceManufacturer',
      'deviceModel',
      'deviceType',
    ])
      assert.ok(!(key in p));
  });
  await test('string lengths capped for backend', async () => {
    const p = await supportRuntime({
      device: { brand: 'x'.repeat(100), modelName: 'x'.repeat(200) },
    })();
    assert.equal(p.deviceBrand.length, 64);
    assert.equal(p.deviceModel.length, 128);
  });
  await test('invalid screen metrics and density omitted', async () => {
    const p = await supportRuntime({
      screen: () => ({ width: NaN, height: -1 }),
      scale: Infinity,
    })();
    for (const key of ['screenWidth', 'screenHeight', 'screenScale'])
      assert.ok(!(key in p));
  });
  await test('no install ID skips support report', async () =>
    assert.equal(await supportRuntime({ installId: null })(), null));
  await test('unsupported platform skips support report', async () =>
    assert.equal(await supportRuntime({ platform: 'windows' })(), null));
  await test('native metadata unavailable uses config', async () => {
    const p = await supportRuntime({
      native: { version: null, build: null },
    })();
    assert.equal(p.buildNumber, '110');
    assert.equal(p.appVersion, '2.1.14');
  });
  for (const missing of [false, true])
    await test(
      'native app metadata ' +
        (missing ? 'missing module fallback' : 'load and cache'),
      async () => {
        let calls = 0;
        const info = load('lib/device/device-info.ts', {
          '@/config/env': { getAppVersion: () => '2.1.14' },
          'expo-constants': {
            expoConfig: {
              ios: { buildNumber: '999' },
              android: { versionCode: 110 },
            },
          },
          'expo-device': {},
          'react-native': { Platform: { OS: 'android' } },
          'expo-application': new Proxy(
            {},
            {
              get: (_, key) => {
                if (key === '__esModule') return false;
                calls++;
                if (missing) throw Error('Cannot find native module');
                return key === 'nativeBuildVersion' ? '230' : '2.1.15';
              },
              ownKeys: () => ['nativeBuildVersion', 'nativeApplicationVersion'],
              getOwnPropertyDescriptor: () => ({
                enumerable: true,
                configurable: true,
              }),
            },
          ),
        });
        const first = info.loadNativeAppInfo();
        const second = info.loadNativeAppInfo();
        assert.equal(first, second);
        await first;
        assert.equal(info.getBuildNumber(), missing ? '110' : '230');
        assert.equal(
          info.getInstalledAppVersion(),
          missing ? '2.1.14' : '2.1.15',
        );
        const readsAfterLoad = calls;
        await info.loadNativeAppInfo();
        assert.equal(calls, readsAfterLoad);
      },
    );
  await test('logged out does not build or send', async () => {
    const { state, sync } = syncRuntime({
      build: async () => {
        throw Error('must not build');
      },
    });
    await sync.sync(null);
    assert.equal(state.errors.length, 0);
  });
  await test('payload build error is swallowed', async () => {
    const { state, sync } = syncRuntime({
      build: async () => {
        throw Error('bad storage');
      },
    });
    await sync.sync('A');
    assert.equal(state.errors.length, 1);
  });
  await test('same snapshot skipped until 15 minutes', async () => {
    const { state, sync } = syncRuntime();
    await sync.sync('A');
    state.payload = {
      ...state.payload,
      networkType: 'cellular',
      carrier: 'Airtel',
    };
    await sync.sync('A');
    assert.equal(state.sent.length, 1);
    state.clock = 899999;
    await sync.sync('A');
    assert.equal(state.sent.length, 1);
    state.clock = 900000;
    await sync.sync('A');
    assert.equal(state.sent.length, 2);
  });
  await test('app/OTA/OS change triggers fresh report', async () => {
    const { state, sync } = syncRuntime();
    await sync.sync('A');
    for (const field of ['buildNumber', 'updateId', 'osVersion']) {
      state.payload = { ...state.payload, [field]: 'new' };
      await sync.sync('A');
    }
    assert.equal(state.sent.length, 4);
  });
  await test('overlapping foreground calls coalesce', async () => {
    const gate = deferred();
    let calls = 0;
    const { sync } = syncRuntime({
      build: async () => {
        calls++;
        return gate.promise;
      },
    });
    const first = sync.sync('A');
    const second = sync.sync('A');
    assert.equal(first, second);
    gate.resolve({ platform: 'android' });
    await first;
    assert.equal(calls, 1);
  });
  await test('logout while building drops report', async () => {
    const gate = deferred();
    const { state, sync } = syncRuntime({ build: () => gate.promise });
    const run = sync.sync('A');
    state.token = null;
    gate.resolve({ platform: 'android' });
    await run;
    assert.equal(state.sent.length, 0);
  });
  await test('account switch while building drops old report', async () => {
    const gate = deferred();
    const { state, sync } = syncRuntime({ build: () => gate.promise });
    const run = sync.sync('A');
    state.token = 'B';
    gate.resolve({ platform: 'android' });
    await run;
    assert.equal(state.sent.length, 0);
    await sync.sync('B');
    assert.equal(state.sent.length, 1);
  });
  for (const status of [undefined, 408, 429, 500, 503, 400, 401, 403, 404, 422])
    await test(
      'support failure ' + (status ?? 'network') + ' retry limit',
      async () => {
        let attempts = 0;
        const { state, sync } = syncRuntime({
          send: async () => {
            attempts++;
            throw { response: { status } };
          },
        });
        await sync.sync('A');
        assert.equal(
          attempts,
          status === undefined || status >= 500 || [408, 429].includes(status)
            ? 3
            : 1,
        );
        if (status === 404) {
          await sync.sync('A');
          assert.equal(attempts, 1);
        }
        assert.equal(state.errors.length, 1);
      },
    );
  await test('logout during retry delay cancels further sends', async () => {
    const gate = deferred();
    let attempts = 0;
    const { state, sync } = syncRuntime({
      send: async () => {
        attempts++;
        throw { status: 500 };
      },
      sleep: () => gate.promise,
    });
    const run = sync.sync('A');
    await flush();
    state.token = null;
    gate.resolve();
    await run;
    assert.equal(attempts, 1);
  });
  await test('iOS denied consent does not read ad IDs', async () => {
    const { state, reporter } = attributionRuntime({
      consent: async () => ({ status: 'denied', isTrackingAllowed: false }),
    });
    await reporter.report('A', {
      platform: 'ios',
      isPhysicalDevice: false,
      brand: ' Apple ',
    });
    assert.equal(state.anonReads + state.adReads, 0);
    assert.equal(state.sent[0].anonId, null);
    assert.equal(state.sent[0].advertisingId, null);
    assert.equal(state.sent[0].isPhysicalDevice, false);
    assert.equal(state.sent[0].brand, 'Apple');
  });
  await test('consent revoked while reading clears identifiers', async () => {
    let reads = 0;
    const { state, reporter } = attributionRuntime({
      consent: async () =>
        ++reads === 1
          ? { status: 'authorized', isTrackingAllowed: true }
          : { status: 'denied', isTrackingAllowed: false },
    });
    await reporter.report('A', { platform: 'ios' });
    assert.equal(state.sent[0].advertisingId, null);
    assert.equal(state.sent[0].anonId, null);
    assert.equal(state.sent[0].attStatus, 'denied');
  });
  await test('consent read failure degrades to unavailable', async () => {
    const { state, reporter } = attributionRuntime({
      consent: async () => {
        throw Error('missing ATT');
      },
    });
    await reporter.report('A', { platform: 'ios' });
    assert.equal(state.sent[0].advertisingId, null);
    assert.equal(state.sent[0].attStatus, null);
  });
  await test('identifier read failures do not prevent descriptors', async () => {
    const { state, reporter } = attributionRuntime({
      anon: async () => {
        throw Error('SDK failed');
      },
      ad: async () => {
        throw Error('native module unavailable');
      },
    });
    await reporter.report('A', { platform: 'android', osName: 'Android' });
    assert.equal(state.sent[0].osName, 'Android');
    assert.equal(state.sent[0].advertisingId, null);
  });
  await test('blank/zeroed advertising IDs not sent', async () => {
    const { state, reporter } = attributionRuntime({
      anon: async () => ' ',
      ad: async () => '00000000-0000-0000-0000-000000000000',
    });
    await reporter.report('A', { platform: 'android' });
    assert.equal(state.sent[0].advertisingId, null);
    assert.equal(state.sent[0].anonId, null);
  });
  await test('failed attribution send can retry on next trigger', async () => {
    let calls = 0;
    const { state, reporter } = attributionRuntime({
      send: async () => ({ success: ++calls > 1 }),
    });
    await reporter.report('A', { platform: 'android' });
    await reporter.report('A', { platform: 'android' });
    assert.equal(calls, 2);
    assert.equal(state.errors.length, 1);
  });
  await test('five-minute attribution duplicate window', async () => {
    const { state, reporter } = attributionRuntime();
    await reporter.report('A', { platform: 'android' });
    await reporter.report('A', { platform: 'android' });
    assert.equal(state.sent.length, 1);
    state.clock = 300000;
    await reporter.report('A', { platform: 'android' });
    assert.equal(state.sent.length, 2);
  });
  await test('UUID entropy failure/zero bytes do not throw', () => {
    const install = load('lib/device/install-id.ts', {
      '@/store/persistence': { persistStorage: {} },
    });
    assert.equal(
      install.createUuidV4(() => {
        throw Error('no crypto');
      }),
      null,
    );
    assert.equal(
      install.createUuidV4((bytes) => bytes.fill(0)),
      null,
    );
    assert.ok(install.isUuidV4(install.createUuidV4((bytes) => bytes.fill(7))));
  });
  await test('valid stored UUID survives; malformed ID regenerated', () => {
    for (const stored of [uuid, 'invalid']) {
      const map = new Map([['support-install-id-storage-key', stored]]);
      const install = load('lib/device/install-id.ts', {
        '@/store/persistence': {
          persistStorage: {
            getItem: (k) => map.get(k),
            setItem: (k, v) => map.set(k, v),
          },
        },
      });
      const id = install.getInstallId();
      assert.ok(install.isUuidV4(id));
      assert.equal(install.getInstallId(), id);
      if (stored === uuid) assert.equal(id, uuid);
      else assert.notEqual(id, stored);
    }
  });
  await test('unreadable/unwritable storage still reports for process', () => {
    const install = load('lib/device/install-id.ts', {
      '@/store/persistence': {
        persistStorage: {
          getItem: () => {
            throw Error('locked');
          },
          setItem: () => {
            throw Error('disk full');
          },
        },
      },
    });
    assert.ok(install.isUuidV4(install.getInstallId()));
    assert.equal(install.getInstallId(), install.getInstallId());
  });
  await test('install UUID survives logout storage wipe on native/web', () => {
    for (const file of [
      'store/persistence/storage.native.ts',
      'store/persistence/storage.web.ts',
    ])
      assert.match(
        fs.readFileSync(path.join(root, file), 'utf8'),
        /'support-install-id-storage-key'/,
      );
  });
  await test('device report 401 does not log user out', async () => {
    const r = apiRuntime();
    await assert.rejects(
      r.fail({
        response: { status: 401 },
        config: { unauthorizedHandling: 'passthrough' },
      }),
      errors.AuthError,
    );
    assert.equal(r.state.logout, 0);
  });
  await test('ordinary API 401 still logs out', async () => {
    const r = apiRuntime();
    await assert.rejects(
      r.fail({ response: { status: 401 }, config: {} }),
      errors.AuthError,
    );
    assert.equal(r.state.logout, 1);
  });
  await test('queued device report must not move to another account', async () => {
    const r = apiRuntime({ queued: true });
    const run = r.service.reportSupportDeviceApi(
      { installId: uuid, platform: 'android' },
      'A',
    );
    r.state.token = 'B';
    await r.state.queue.shift()();
    await run.catch(noop);
    assert.equal(
      r.state.wire.length,
      0,
      'old account report was sent with ' + r.state.wire[0]?.auth,
    );
  });
  await test('queued attribution must not move to another account', async () => {
    const r = apiRuntime({ queued: true });
    const run = r.service.registerDeviceApi(
      {
        platform: 'android',
        anonId: 'account-A-anon',
        advertisingId: 'ad',
        attStatus: null,
      },
      'A',
    );
    r.state.token = 'B';
    await r.state.queue.shift()();
    await run.catch(noop);
    assert.equal(
      r.state.wire.length,
      0,
      'account A ad identifiers were sent with ' + r.state.wire[0]?.auth,
    );
  });
  await test('account switch during encryption must cancel report', async () => {
    const gate = deferred();
    const r = apiRuntime({ encrypt: () => gate.promise });
    const run = r.service.reportSupportDeviceApi(
      { installId: uuid, platform: 'android' },
      'A',
    );
    await flush();
    r.state.token = 'B';
    gate.resolve({ encrypted: true });
    await run.catch(noop);
    assert.equal(
      r.state.wire.length,
      0,
      'encrypted old report was sent with ' + r.state.wire[0]?.auth,
    );
  });

  await test('same-session API reports still reach backend', async () => {
    const r = apiRuntime();
    await r.service.reportSupportDeviceApi(
      { installId: uuid, platform: 'android' },
      'A',
    );
    await r.service.registerDeviceApi(
      {
        platform: 'android',
        anonId: 'anon',
        advertisingId: null,
        attStatus: null,
      },
      'A',
    );
    assert.equal(r.state.wire.length, 2);
    assert.ok(r.state.wire.every((p) => p.auth === 'Bearer A'));
  });
  await test('queued report after logout is dropped', async () => {
    const r = apiRuntime({ queued: true });
    const run = r.service.reportSupportDeviceApi(
      { installId: uuid, platform: 'android' },
      'A',
    );
    r.state.token = null;
    await r.state.queue.shift()();
    await run.catch(noop);
    assert.equal(r.state.wire.length, 0);
    assert.equal(r.state.logout, 0);
  });
  await test('ordinary API requests remain independent of original token', async () => {
    const r = apiRuntime({ queued: true });
    const run = r.api.apiRequest('/api/v1/users/profile', 'GET');
    r.state.token = 'B';
    await r.state.queue.shift()();
    await run;
    assert.equal(r.state.wire[0].auth, 'Bearer B');
  });
  await test('support delivery passes originating token to transport', async () => {
    let passed;
    const { sync } = syncRuntime({
      send: async (_, token) => {
        passed = token;
      },
    });
    await sync.sync('A');
    assert.equal(passed, 'A');
  });
  await test('attribution delivery passes originating token to transport', async () => {
    let passed;
    const { reporter } = attributionRuntime({
      send: async (_, token) => {
        passed = token;
        return { success: true };
      },
    });
    await reporter.report('A', { platform: 'android' });
    assert.equal(passed, 'A');
  });
  await test('new-session report still succeeds after old queued report drops', async () => {
    const r = apiRuntime({ queued: true });
    const old = r.service.reportSupportDeviceApi(
      { installId: uuid, platform: 'android' },
      'A',
    );
    r.state.token = 'B';
    const current = r.service.reportSupportDeviceApi(
      { installId: uuid, platform: 'android' },
      'B',
    );
    await r.state.queue.shift()();
    await old.catch(noop);
    await r.state.queue.shift()();
    await current;
    assert.equal(r.state.wire.length, 1);
    assert.equal(r.state.wire[0].auth, 'Bearer B');
  });
  await test('foreground subscription cleans up and never blocks mounting', async () => {
    let effect,
      listener,
      removed = false,
      calls = 0;
    load('hooks/useSupportDeviceSync.ts', {
      '@/api/services/users.service': { reportSupportDeviceApi: noop },
      '@/lib/device/support-device': { buildSupportDevicePayload: noop },
      '@/lib/device/support-device-sync': {
        createSupportDeviceSync: () => ({
          sync: async () => {
            calls++;
          },
        }),
      },
      '@/lib/observability': { logError: noop },
      '@/store/auth': {
        useAuthStore: Object.assign((selector) => selector({ token: 'A' }), {
          getState: () => ({ token: 'A' }),
        }),
      },
      react: {
        useEffect: (cb) => {
          effect = cb;
        },
      },
      'react-native': {
        AppState: {
          addEventListener: (_, cb) => {
            listener = cb;
            return {
              remove: () => {
                removed = true;
              },
            };
          },
        },
      },
    }).useSupportDeviceSync(true);
    const cleanup = effect();
    assert.equal(calls, 1);
    listener('background');
    assert.equal(calls, 1);
    listener('active');
    assert.equal(calls, 2);
    cleanup();
    assert.equal(removed, true);
  });
  const passed = results.filter((r) => r.status === 'PASS').length;
  console.log(
    '\n' +
      passed +
      '/' +
      results.length +
      ' passed. Native device/E2E backend tests are separate.',
  );
  process.exitCode = passed === results.length ? 0 : 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
