// Metro picks `.native.ts` on iOS/Android and `.web.ts` on web. This stub is
// the stable TypeScript import target.
export {
  attributionStorage,
  isAttributionStorageEncrypted,
  readV1InstallAttribution,
} from './attribution-storage.native';
