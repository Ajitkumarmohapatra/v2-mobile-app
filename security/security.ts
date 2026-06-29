// Metro resolves `security.native.ts` on iOS/Android and `security.web.ts` on
// web. This stub gives TypeScript a stable import target; it is not used at
// runtime on native (the platform file wins).
export { initializeSecurity } from './security.native';
export type { SecurityResult } from './security.native';
