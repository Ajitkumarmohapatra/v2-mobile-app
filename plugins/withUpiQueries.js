const { withAndroidManifest } = require('@expo/config-plugins');

const UPI_SCHEMES = [
  'upi',
  'tez',
  'gpay',
  'phonepe',
  'paytmmp',
  'paytm',
  'bhim',
  'credpay',
];

const UPI_PACKAGES = [
  'com.google.android.apps.nbu.paisa.user',
  'com.phonepe.app',
  'net.one97.paytm',
];

function viewIntentForScheme(scheme) {
  return {
    action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
    category: [{ $: { 'android:name': 'android.intent.category.BROWSABLE' } }],
    data: [{ $: { 'android:scheme': scheme } }],
  };
}

function hasScheme(intents, scheme) {
  return intents.some((intent) =>
    (intent?.data ?? []).some((data) => data?.$?.['android:scheme'] === scheme),
  );
}

module.exports = function withUpiQueries(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    if (!Array.isArray(manifest.queries) || manifest.queries.length === 0) {
      manifest.queries = [{}];
    }

    const queries = manifest.queries[0];
    if (!Array.isArray(queries.intent)) queries.intent = [];
    if (!Array.isArray(queries.package)) queries.package = [];

    for (const scheme of UPI_SCHEMES) {
      if (!hasScheme(queries.intent, scheme)) {
        queries.intent.push(viewIntentForScheme(scheme));
      }
    }

    for (const name of UPI_PACKAGES) {
      const declared = queries.package.some(
        (entry) => entry?.$?.['android:name'] === name,
      );
      if (!declared) queries.package.push({ $: { 'android:name': name } });
    }

    return modConfig;
  });
};
