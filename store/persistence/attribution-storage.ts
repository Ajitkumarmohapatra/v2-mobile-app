// Metro picks `.native.ts` on iOS/Android and `.web.ts` on web. This stub is
// the stable TypeScript import target.
export {
  attributionStorage,
  isAttributionStorageEncrypted,
  readLegacyInstallAttribution,
} from './attribution-storage.native';
