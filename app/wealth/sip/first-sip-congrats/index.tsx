import { findVideo, useVideoManifest } from '@/api/queries/useVideoManifest';
import StoryVideo from '@/components/ui-v2/story-video/story-video';
import { AppRoute, href } from '@/lib/routes';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { View } from 'react-native';

export default function FirstSipCongratsScreen() {
  const { data: manifest, isLoading, isError } = useVideoManifest();
  const firstSip = findVideo(manifest, 'first_sip');

  const goHome = useCallback(() => {
    router.replace(href(AppRoute.Home));
  }, []);

  const stories = useMemo(
    () => (firstSip ? [{ url: firstSip.url }] : []),
    [firstSip],
  );

  useEffect(() => {
    if (!isLoading && (isError || !firstSip)) goHome();
  }, [firstSip, goHome, isError, isLoading]);

  if (isLoading || isError || !firstSip) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

  return (
    <StoryVideo
      segmentDuration={firstSip.segmentDuration ?? 8}
      stories={stories}
      onFallback={goHome}
      onSkip={goHome}
    />
  );
}
