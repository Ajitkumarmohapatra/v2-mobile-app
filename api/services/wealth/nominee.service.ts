import type { NomineeItem } from '@/api/types/wealth';

import { wealthPath, wealthPost } from './wealth-http';

export function createNomineesApi(
  nominees: NomineeItem[],
): Promise<{ success?: boolean; message?: string }> {
  return wealthPost<
    { success?: boolean; message?: string },
    { nominees: NomineeItem[] }
  >(wealthPath('/nominees'), { nominees });
}
