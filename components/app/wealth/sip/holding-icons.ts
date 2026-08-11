import type { ImageSource } from 'expo-image';

export const HOLDING_ICONS: Record<string, ImageSource> = {
  equity: require('@/assets/images/wealth/holding-stocks.png'),
  stocks: require('@/assets/images/wealth/holding-stocks.png'),
  fd: require('@/assets/images/wealth/holding-fd.png'),
  debt: require('@/assets/images/wealth/holding-fd.png'),
  gold: require('@/assets/images/wealth/holding-gold.png'),
};
