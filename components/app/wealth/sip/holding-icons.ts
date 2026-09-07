import { RemoteImage, remoteImageSource } from '@/lib/assets';
import type { HoldingBucket } from '@/lib/wealth/fund-allocation';
import type { ImageSource } from 'expo-image';

export const HOLDING_ART: Partial<Record<HoldingBucket, ImageSource>> = {
  stocks: remoteImageSource(RemoteImage.HoldingStocks),
  fd: remoteImageSource(RemoteImage.HoldingFd),
  gold: remoteImageSource(RemoteImage.HoldingGold),
};
