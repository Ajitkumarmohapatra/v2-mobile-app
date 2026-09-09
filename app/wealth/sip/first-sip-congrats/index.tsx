import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { logAnalyticsEventOnce } from '@/analytics/once';
import { findVideo, useVideoManifest } from '@/api/queries/useVideoManifest';
import StoryVideo from '@/components/ui-v2/story-video/story-video';
import { useScreenBackHandler } from '@/hooks/shared';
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

  useScreenBackHandler(goHome);

  const stories = useMemo(
    () => (firstSip ? [{ url: firstSip.url }] : []),
    [firstSip],
  );

  useEffect(() => {
    if (!isLoading && (isError || !firstSip)) goHome();
  }, [firstSip, goHome, isError, isLoading]);

  useEffect(() => {
    if (!firstSip) return;
    logAnalyticsEventOnce(
      ANALYTICS_EVENT_NAMES.WEALTH_SIP_FIRST_CONGRATS_VIEWED,
      'first_sip',
      'viewed',
    );
  }, [firstSip]);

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
