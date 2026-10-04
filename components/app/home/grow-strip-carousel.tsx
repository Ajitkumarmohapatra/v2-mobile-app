import {
  GrowStrip,
  type GrowStripTone,
} from '@/components/app/home/grow-strip';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

const AUTO_ADVANCE_MS = 3000;

export interface GrowStripSlide {
  id: string;
  title: string;
  subtitle: string | null;
  tone: GrowStripTone;
  showIndicator?: boolean;
  onPress: () => void;
}

function SlideStrip({ slide }: { slide: GrowStripSlide }) {
  return (
    <GrowStrip
      title={slide.title}
      subtitle={slide.subtitle}
      tone={slide.tone}
      showIndicator={slide.showIndicator}
      onPress={slide.onPress}
      className="grow rounded-none"
    />
  );
}

export function GrowStripCarousel({
  slides,
}: {
  slides: readonly GrowStripSlide[];
}) {
  const scrollRef = useRef<ScrollView>(null);
  const currentIndexRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastTouchAtRef = useRef(0);
  const [width, setWidth] = useState(0);
  const slideCount = slides.length;
  const isCarouselReady = slideCount > 1 && width > 0;

  useFocusEffect(
    useCallback(() => {
      if (!isCarouselReady) {
        currentIndexRef.current = 0;
        return;
      }
      const timer = setInterval(() => {
        const wasTouchedRecently =
          Date.now() - lastTouchAtRef.current < AUTO_ADVANCE_MS;
        if (isDraggingRef.current || wasTouchedRecently) return;
        if (currentIndexRef.current >= slideCount) {
          scrollRef.current?.scrollTo({ x: 0, animated: false });
          currentIndexRef.current = 0;
        }
        const nextIndex = currentIndexRef.current + 1;
        scrollRef.current?.scrollTo({ x: nextIndex * width, animated: true });
        currentIndexRef.current = nextIndex;
      }, AUTO_ADVANCE_MS);
      return () => clearInterval(timer);
    }, [isCarouselReady, slideCount, width]),
  );

  if (slideCount === 0) return null;

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    setWidth((current) =>
      Math.abs(current - nextWidth) > 0.5 ? nextWidth : current,
    );
  };

  const markTouched = () => {
    lastTouchAtRef.current = Date.now();
  };

  const syncIndexWithScrollPosition = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const offset = event.nativeEvent.contentOffset.x;
    const isOnFirstSlideCopy = offset >= slideCount * width - 1;
    if (isOnFirstSlideCopy) {
      scrollRef.current?.scrollTo({ x: 0, animated: false });
      currentIndexRef.current = 0;
      return;
    }
    currentIndexRef.current = Math.round(offset / width);
  };

  const handleDragStart = () => {
    isDraggingRef.current = true;
    markTouched();
  };

  const handleDragEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    isDraggingRef.current = false;
    markTouched();
    syncIndexWithScrollPosition(event);
  };

  return (
    <View className="w-full overflow-hidden rounded-xl" onLayout={handleLayout}>
      {isCarouselReady ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="items-stretch"
          onTouchStart={markTouched}
          onScrollBeginDrag={handleDragStart}
          onScrollEndDrag={handleDragEnd}
          onMomentumScrollEnd={syncIndexWithScrollPosition}
        >
          {[...slides, slides[0]].map((slide, index) => {
            const isFirstSlideCopy = index === slideCount;
            return (
              <View
                key={isFirstSlideCopy ? `${slide.id}-copy` : slide.id}
                accessibilityElementsHidden={isFirstSlideCopy}
                importantForAccessibility={
                  isFirstSlideCopy ? 'no-hide-descendants' : 'auto'
                }
                style={{ width }}
              >
                <SlideStrip slide={slide} />
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <SlideStrip slide={slides[0]} />
      )}
    </View>
  );
}
