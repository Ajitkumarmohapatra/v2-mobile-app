import type { HoldingBucket } from '@/lib/wealth/fund-allocation';
import type { ImageSource } from 'expo-image';

export const HOLDING_ART: Partial<Record<HoldingBucket, ImageSource>> = {
  stocks: require('@/assets/images/wealth/holding-stocks.png'),
  fd: require('@/assets/images/wealth/holding-fd.png'),
  gold: require('@/assets/images/wealth/holding-gold.png'),
};
