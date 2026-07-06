import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useCallback, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type ViewProps,
} from 'react-native';

export interface PromoBannerSlide {
  id: string;
  title: string;
  highlight?: string;
  highlightPrefix?: string;
  highlightSuffix?: string;
  highlightSubtext?: string;
  footnote?: string;
  /** Tailwind background token class, e.g. `bg-flow-save-tint`. */
  backgroundClassName?: string;
  /** Tailwind text/accent token class for highlight, e.g. `text-flow-save-teal`. */
  accentClassName?: string;
}

export interface PromoBannerCarouselProps extends ViewProps {
  slides?: PromoBannerSlide[];
  className?: string;
  /** Horizontal padding already applied by parent — used for slide width. */
  contentWidth?: number;
}

const DEFAULT_SLIDES: PromoBannerSlide[] = [
  {
    id: 'save',
    title: 'Invest in Stocks + FD + Gold with one-click SIP',
    highlightPrefix: '~',
    highlight: '15',
    highlightSuffix: '% p.a.*',
    highlightSubtext: 'Returns',
    footnote:
      '*Investment returns mentioned are as per last 5 year historical returns.',
    backgroundClassName: 'bg-flow-save-tint',
    accentClassName: 'text-flow-save-teal',
  },
  {
    id: 'borrow',
    title: 'Access instant cash without selling SIP',
    highlightPrefix: '@',
    highlight: '9.99',
    highlightSuffix: '% p.a.*',
    highlightSubtext: 'Interest',
    footnote: '*Borrowing rates are linked to RBI REPO rate.',
    backgroundClassName: 'bg-flow-borrow-tint',
    accentClassName: 'text-flow-borrow-slate',
  },
  {
    id: 'funds',
    title: "Your money invested with India's top funds",
    footnote: '*T&C apply',
    backgroundClassName: 'bg-bg-chip',
    accentClassName: 'text-brand-accent',
  },
];

/** BM Design promo `Banner carousel` — horizontal paging slides. */
export function PromoBannerCarousel({
  slides = DEFAULT_SLIDES,
  className,
  contentWidth,
  ...viewProps
}: PromoBannerCarouselProps) {
  const { width: windowWidth } = useWindowDimensions();
  const slideWidth = contentWidth ?? windowWidth - 32;
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.round(event.nativeEvent.contentOffset.x / slideWidth);
      setActiveIndex(index);
    },
    [slideWidth],
  );

  return (
    <View className={cn('w-full gap-space-8', className)} {...viewProps}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        snapToInterval={slideWidth}
      >
        {slides.map((slide) => (
          <View
            key={slide.id}
            style={{ width: slideWidth }}
            className={cn(
              'h-[84px] justify-center rounded-small-card px-space-16',
              slide.backgroundClassName ?? 'bg-bg-chip',
            )}
          >
            <View className="flex-row items-center justify-between">
              <Text
                className={cn(
                  'max-w-[58%]',
                  textStyleClassName(mobileTextStyles.secondary, {
                    colorClass: 'text-text-primary',
                  }),
                )}
              >
                {slide.title}
              </Text>
              {slide.highlight ? (
                <View className="items-end">
                  <View className="flex-row items-end">
                    {slide.highlightPrefix ? (
                      <Text
                        className={cn(
                          textStyleClassName(mobileTextStyles.body, {
                            colorClass:
                              slide.accentClassName ?? 'text-brand-accent',
                          }),
                        )}
                      >
                        {slide.highlightPrefix}
                      </Text>
                    ) : null}
                    <Text
                      className={cn(
                        textStyleClassName(mobileTextStyles.largeNumbers, {
                          colorClass:
                            slide.accentClassName ?? 'text-brand-accent',
                        }),
                      )}
                    >
                      {slide.highlight}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-space-4">
                    {slide.highlightSuffix ? (
                      <Text
                        className={textStyleClassName(
                          mobileTextStyles.tertiary,
                          {
                            colorClass: 'text-text-secondary',
                          },
                        )}
                      >
                        {slide.highlightSuffix}
                      </Text>
                    ) : null}
                    {slide.highlightSubtext ? (
                      <Text
                        className={textStyleClassName(
                          mobileTextStyles.tertiary,
                          {
                            colorClass: 'text-text-secondary',
                          },
                        )}
                      >
                        {slide.highlightSubtext}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : null}
            </View>
            {slide.footnote ? (
              <Text
                className={cn(
                  'mt-space-4',
                  textStyleClassName(mobileTextStyles.tertiary, {
                    colorClass: 'text-text-tertiary',
                  }),
                )}
                numberOfLines={1}
              >
                {slide.footnote}
              </Text>
            ) : null}
          </View>
        ))}
      </ScrollView>

      {slides.length > 1 ? (
        <View className="flex-row items-center justify-center gap-space-4">
          {slides.map((slide, index) => (
            <View
              key={slide.id}
              className={cn(
                'h-1 rounded-pill',
                index === activeIndex
                  ? 'w-4 bg-brand-stepper'
                  : 'w-1 bg-bg-nav',
              )}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export { DEFAULT_SLIDES as defaultPromoBannerSlides };
