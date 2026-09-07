import { useVideoManifest } from '@/api/queries/useVideoManifest';
import StoryVideo from '@/components/ui-v2/story-video/story-video';
import { useScreenBackHandler } from '@/hooks/shared';
import { AppRoute, href } from '@/lib/routes';
import { useWelcomeStoryStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { Redirect, router } from 'expo-router';
import { useCallback } from 'react';

const WELCOME_VIDEO_URL =
  'https://assets.blinkmoney.in/mobile-app/onboarding/welcome-v2.mp4';
const DEFAULT_SEGMENT_DURATION_SECONDS = 8;
const WELCOME_STORIES = [{ url: WELCOME_VIDEO_URL }];

export default function SignupWelcomeScreen() {
  const { data: manifest } = useVideoManifest();
  const userId = useUserStore((state) => state.user?.id);
  const isPresentingWelcomeStory = useWelcomeStoryStore((state) =>
    userId ? state.isPresentingWelcomeStory(userId) : false,
  );
  const welcomeVideo = manifest?.assets.find(
    (asset) => asset.url === WELCOME_VIDEO_URL,
  );
  const continueOnboarding = useCallback(() => {
    if (userId) {
      useWelcomeStoryStore.getState().finishWelcomeStory(userId);
    }
    router.replace(href(AppRoute.Home));
  }, [userId]);

  useScreenBackHandler(continueOnboarding);

  if (!isPresentingWelcomeStory) {
    return <Redirect href={href(AppRoute.Home)} />;
  }

  return (
    <StoryVideo
      segmentDuration={
        welcomeVideo?.segmentDuration ?? DEFAULT_SEGMENT_DURATION_SECONDS
      }
      stories={WELCOME_STORIES}
      onSkip={continueOnboarding}
    />
  );
}
