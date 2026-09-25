import type { NomineeItem, NomineeRecord } from '@/api/types/wealth';
import { wealthGet, wealthPath, wealthPost } from './wealth-http';

export const nomineeApi = {
  getNominees: () => wealthGet<NomineeRecord[]>(wealthPath('/nominees')),
  saveNominees: (nominees: NomineeItem[]) =>
    wealthPost<NomineeRecord[], { nominees: NomineeItem[] }>(
      wealthPath('/nominees'),
      { nominees },
    ),
};
