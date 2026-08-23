// Metro picks `.native.ts` on iOS/Android and `.web.ts` on web. This stub is
// the stable TypeScript import target.
export {
  clearV1Session,
  readV1Item,
  removeV1Item,
  v1StorageStatus,
  type V1StorageStatus,
} from './v1-storage.native';
