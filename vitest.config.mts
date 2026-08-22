import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Node-environment tests for the React-free model files only.
 *
 * The six files under test (`lib/wealth/*-model.ts`, `lib/home/activity-model`,
 * `lib/wealth/sip-order-status`, `api/services/wealth/sip-status-policy`) were
 * deliberately kept free of React and of the query layer so the two things most
 * likely to be wrong — which order lands in which bucket, and what a status
 * lets a screen offer — can be exercised without mounting a screen. Nothing
 * here renders, so no React Native transform or jsdom is set up; adding a
 * component test means adding that machinery first, on purpose.
 */
export default defineConfig({
  resolve: {
    alias: [
      // Order matters: the more specific entry has to be tried first.
      {
        find: /^@\/lib\/observability$/,
        replacement: fileURLToPath(
          new URL('./tests/stubs/observability.ts', import.meta.url),
        ),
      },
      { find: /^@\//, replacement: fileURLToPath(new URL('./', import.meta.url)) },
    ],
  },
  test: {
    environment: 'node',
    // `lib/**` is included as well as `tests/**`: `lib/wealth/kyc-status-recheck.test.ts`
    // sits beside its subject and was silently unmatched by the old glob, so it
    // never ran.
    include: ['tests/**/*.test.ts', 'lib/**/*.test.ts'],
  },
});
