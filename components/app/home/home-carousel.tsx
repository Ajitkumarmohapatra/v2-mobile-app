import { cn } from '@/lib/utils';
import { useCallback, useState, type ReactNode } from 'react';
import {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  View,
} from 'react-native';

export type CarouselSlide = { id: string; content: ReactNode };

/**
 * Shared home carousel: measures its own width (so it stays inside the
 * constrained page column instead of the full window), snaps each card to the
 * viewport, and keeps an 8px gap between cards. Used by every home carousel so
 * they behave uniformly.
 */
export function HomeCarousel({
  slides,
  gap = 8,
  stretch = false,
  peek = 0,
}: {
  slides: CarouselSlide[];
  gap?: number;
  stretch?: boolean;
  /** Space reserved to reveal the next card in a multi-slide carousel. */
  peek?: number;
}) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(0);
  const slideWidth = Math.max(0, width - (slides.length > 1 ? peek : 0));

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setWidth((prev) => (Math.abs(prev - next) > 0.5 ? next : prev));
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!width) return;
      setActive(
        Math.round(event.nativeEvent.contentOffset.x / (slideWidth + gap)),
      );
    },
    [width, slideWidth, gap],
  );

  return (
    <View className="w-full gap-3" onLayout={onLayout}>
      <ScrollView
        contentContainerStyle={{
          alignItems: stretch ? 'stretch' : undefined,
          paddingRight: slides.length > 1 ? peek : 0,
        }}
        decelerationRate="fast"
        disableIntervalMomentum
        horizontal
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        snapToAlignment="start"
        snapToInterval={slideWidth + gap}
      >
        {width > 0
          ? slides.map((slide, index) => (
              <View
                key={slide.id}
                style={{
                  width: slideWidth,
                  marginRight: index < slides.length - 1 ? gap : 0,
                }}
              >
                {slide.content}
              </View>
            ))
          : null}
      </ScrollView>

      {slides.length > 1 ? (
        <View className="flex-row items-center justify-center gap-2">
          {slides.map((slide, index) => (
            <View
              key={slide.id}
              className={cn(
                'rounded-[200px]',
                index === active
                  ? 'h-2 w-6 bg-brand-accent'
                  : 'size-2 bg-brand-secondary',
              )}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
