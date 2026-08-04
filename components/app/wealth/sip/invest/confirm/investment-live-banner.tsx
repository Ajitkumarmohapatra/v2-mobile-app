import {
  cdnAssetUrl,
  findVideo,
  useVideoManifest,
} from '@/api/queries/useVideoManifest';
import { AppRoute, href } from '@/lib/routes';
import { router } from 'expo-router';
import { Image, Pressable } from 'react-native';

/** First-SIP video thumbnail shown after the investment goes live. */
export function InvestmentLiveBanner() {
  const { data: videoManifest } = useVideoManifest();
  const videoThumbnailUrl = cdnAssetUrl(
    videoManifest,
    findVideo(videoManifest, 'first_sip')?.thumbnailPath,
  );

  if (!videoThumbnailUrl) return null;

  return (
    <Pressable
      accessibilityLabel="Watch a message from our founder"
      accessibilityRole="button"
      className="w-full overflow-hidden rounded-3xl bg-bg-card"
      onPress={() => router.push(href(AppRoute.SipFirstSipCongrats))}
    >
      <Image
        accessibilityIgnoresInvertColors
        resizeMode="cover"
        source={{ uri: videoThumbnailUrl }}
        style={{ width: '100%', aspectRatio: 1440 / 491 }}
      />
    </Pressable>
  );
}
