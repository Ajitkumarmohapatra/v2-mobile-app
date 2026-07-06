import { Rta } from './holdings.types';

// Display order intentionally follows the backend Rta enum declaration order.
export const RTA_ORDER = Object.values(Rta);
export const TOTAL_RTA_COUNT = RTA_ORDER.length;

export const RTA_LABEL: Record<Rta, string> = {
  [Rta.CAMS]: 'CAMS',
  [Rta.KFIN]: 'KFinTech',
};
