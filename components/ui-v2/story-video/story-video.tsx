import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { Pause, Play, Volume2, VolumeOff } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../button';

const READY_TIMEOUT_MS = 4000;
const STALL_TIMEOUT_MS = 5000;
// Restart the current segment (vs going back) when tapped this far into it.
const RESTART_THRESHOLD_S = 2;

export interface Story {
  /** Remote video URL. */
  url: string;
}

interface StoryVideoProps {
  /** Ordered list of story clips to play. */
  stories: Story[];
  /**
   * Length of each progress-bar segment in seconds. Every clip is split into
   * `ceil(clipDuration / segmentDuration)` segments — tapping advances one
   * segment at a time, Instagram-style.
   */
  segmentDuration: number;
  /** Called when the Skip button is pressed. */
  onSkip: () => void;
  /** Called after the last story finishes. Defaults to `onSkip`. */
  onComplete?: () => void;
  /** Called on playback error or slow first-frame. Defaults to `onSkip`. */
  onFallback?: () => void;
}

/** `player` is an imperative expo-video handle, driven by assignment. */
function seekTo(player: VideoPlayer, seconds: number): void {
  player.currentTime = seconds;
}

function setPlayerMuted(player: VideoPlayer, muted: boolean): void {
  player.muted = muted;
}

// Slim WhatsApp/Instagram-style segmented story bar.
function StoryProgress({
  currentIndex,
  total,
  progress,
}: {
  currentIndex: number;
  total: number;
  progress: Animated.Value;
}) {
  return (
    <View className="w-full flex-row gap-1">
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          className="h-[0.75rem] flex-1 overflow-hidden rounded-full bg-neutrals-white/40"
        >
          {index < currentIndex ? (
            <View className="h-full w-full bg-neutrals-white" />
          ) : index === currentIndex ? (
            <Animated.View
              className="h-full bg-neutrals-white"
              style={{
                width: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              }}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

export default function StoryVideo({
  stories,
  segmentDuration,
  onSkip,
  onComplete,
  onFallback,
}: StoryVideoProps) {
  const total = stories.length;
  const [isReady, setIsReady] = useState(false);
  const [videoIndex, setVideoIndex] = useState(0);
  const [segmentCount, setSegmentCount] = useState(1);
  const [currentSegment, setCurrentSegment] = useState(0);
  const [muted, setMuted] = useState(Platform.OS === 'web');
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const fellBackRef = useRef(false);

  const complete = useCallback(() => {
    (onComplete ?? onSkip)();
  }, [onComplete, onSkip]);

  const player = useVideoPlayer(
    { uri: stories[0]?.url ?? '', useCaching: true },
    (p: VideoPlayer) => {
      p.timeUpdateEventInterval = 0.1;
      p.staysActiveInBackground = false;
      // Browsers block autoplay with sound; native is unaffected.
      p.muted = Platform.OS === 'web';
      p.play();
    },
  );

  const fallback = useCallback(() => {
    if (fellBackRef.current) return;
    fellBackRef.current = true;
    (onFallback ?? onSkip)();
  }, [onFallback, onSkip]);

  // First-frame timeout: slow network → fall back.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isReady) fallback();
    }, READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isReady, fallback]);

  // Auto-break the loaded clip into fixed-length segments.
  const computeSegmentCount = useCallback(() => {
    const duration = player.duration || 0;
    if (duration <= 0 || segmentDuration <= 0) return 1;
    return Math.max(Math.ceil(duration / segmentDuration), 1);
  }, [player, segmentDuration]);

  const goToVideo = useCallback(
    (index: number) => {
      if (index >= total) {
        complete();
        return;
      }
      const clamped = Math.max(index, 0);
      setVideoIndex(clamped);
      setCurrentSegment(0);
      progress.setValue(0);
      // replaceAsync loads off the UI thread → no hitch between clips.
      void player
        .replaceAsync({ uri: stories[clamped].url, useCaching: true })
        .then(() => player.play())
        .catch(() => fallback());
    },
    [complete, fallback, player, progress, stories, total],
  );

  const goNext = useCallback(() => {
    if (currentSegment < segmentCount - 1) {
      seekTo(player, (currentSegment + 1) * segmentDuration);
      player.play();
    } else {
      goToVideo(videoIndex + 1);
    }
  }, [
    currentSegment,
    goToVideo,
    player,
    segmentCount,
    segmentDuration,
    videoIndex,
  ]);

  // Instagram behavior: restart current segment if >2s in, else previous.
  const goPrev = useCallback(() => {
    const segmentStart = currentSegment * segmentDuration;
    const intoSegment = player.currentTime - segmentStart;
    if (intoSegment > RESTART_THRESHOLD_S) {
      seekTo(player, segmentStart);
      player.play();
    } else if (currentSegment > 0) {
      seekTo(player, (currentSegment - 1) * segmentDuration);
      player.play();
    } else {
      goToVideo(videoIndex - 1);
    }
  }, [currentSegment, goToVideo, player, segmentDuration, videoIndex]);

  useEventListener(player, 'statusChange', ({ status, error }) => {
    if (status === 'readyToPlay') {
      setIsReady(true);
      setSegmentCount(computeSegmentCount());
    }
    if (status === 'error') {
      if (__DEV__) console.warn('[story-video] playback error', error);
      fallback();
    }
  });

  // Mid-playback stall watchdog + segment tracking.
  const stallTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (stallTimer.current) clearTimeout(stallTimer.current);
    stallTimer.current = setTimeout(() => {
      if (!fellBackRef.current && player.status === 'loading') fallback();
    }, STALL_TIMEOUT_MS);

    if (segmentDuration <= 0) return;
    const count = computeSegmentCount();
    if (count !== segmentCount) setSegmentCount(count);
    const segment = Math.min(
      Math.floor(currentTime / segmentDuration),
      count - 1,
    );
    setCurrentSegment(segment);
    progress.setValue(
      Math.min((currentTime - segment * segmentDuration) / segmentDuration, 1),
    );
  });

  useEffect(
    () => () => {
      if (stallTimer.current) clearTimeout(stallTimer.current);
    },
    [],
  );

  // Natural end → next clip.
  useEventListener(player, 'playToEnd', () => goToVideo(videoIndex + 1));

  const toggleMute = useCallback(() => {
    const next = !muted;
    setPlayerMuted(player, next);
    setMuted(next);
  }, [muted, player]);

  useEventListener(player, 'playingChange', ({ isPlaying: playing }) => {
    setIsPlaying(playing);
  });

  const togglePlay = useCallback(() => {
    if (player.playing) {
      player.pause();
    } else {
      player.play();
    }
  }, [player]);

  return (
    <View className="h-full w-full flex-1 overflow-hidden bg-neutrals-black">
      {/* expo-video's VideoView is a native view without a cssInterop
          registration — `className` is dropped, so size it with `style`. */}
      <VideoView
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        fullscreenOptions={{ enable: false }}
        nativeControls={false}
        player={player}
      />
      <View
        pointerEvents="box-none"
        className="absolute top-4 z-[3] w-full px-3"
      >
        <StoryProgress
          currentIndex={currentSegment}
          progress={progress}
          total={segmentCount}
        />
      </View>
      <View className="absolute left-0 top-0 z-[2] h-full w-full flex-1 flex-row items-center justify-between gap-6">
        <Pressable
          accessibilityLabel="Previous story"
          className="h-full w-full flex-1"
          onLongPress={() => player.pause()}
          onPress={goPrev}
          onPressOut={() => player.play()}
        />
        <Pressable
          accessibilityLabel="Next story"
          className="h-full w-full flex-1"
          onLongPress={() => player.pause()}
          onPress={goNext}
          onPressOut={() => player.play()}
        />
      </View>
      <View className="absolute bottom-8 left-0 z-[3] flex h-fit w-full flex-1 flex-row items-center justify-between gap-4 px-4">
        {Platform.OS === 'web' && (
          <View className="flex w-fit flex-row items-center justify-center gap-2">
            <Button
              accessibilityLabel={muted ? 'Unmute' : 'Mute'}
              icon={muted ? VolumeOff : Volume2}
              size="icon-sm"
              variant="secondary"
              onPress={toggleMute}
            />
            <Button
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              icon={isPlaying ? Pause : Play}
              size="icon-sm"
              variant="secondary"
              onPress={togglePlay}
            />
          </View>
        )}
        <Button
          accessibilityLabel="Skip"
          className="px-6"
          size="sm"
          variant="default"
          onPress={onSkip}
        >
          Skip
        </Button>
      </View>
    </View>
  );
}
