import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import {
  Children,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import ReanimatedCarousel, {
  type ICarouselInstance,
} from 'react-native-reanimated-carousel';

import { cn } from '@/lib/utils';

import { Button } from '../button';

/* -------------------------------------------------------------------------- */
/* Context                                                                     */
/* -------------------------------------------------------------------------- */

export type CarouselOrientation = 'horizontal' | 'vertical';

interface CarouselContextValue {
  carouselRef: RefObject<ICarouselInstance | null>;
  orientation: CarouselOrientation;
  loop: boolean;
  autoPlay: boolean;
  autoPlayInterval: number;
  /** Slide extent on the cross axis (px). */
  height: number;
  /** Measured viewport width (px). */
  width: number;
  setWidth: (w: number) => void;
  selectedIndex: number;
  setSelectedIndex: (i: number) => void;
  itemCount: number;
  setItemCount: (n: number) => void;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  onIndexChange?: (index: number) => void;
}

const CarouselContext = createContext<CarouselContextValue | null>(null);

/** Access the enclosing carousel's state. Throws outside `<Carousel>`. */
export function useCarousel(): CarouselContextValue {
  const ctx = useContext(CarouselContext);
  if (!ctx) throw new Error('useCarousel must be used within <Carousel>');
  return ctx;
}

/* -------------------------------------------------------------------------- */
/* Carousel (root + provider)                                                  */
/* -------------------------------------------------------------------------- */

export interface CarouselProps {
  /** Scroll axis. Default `horizontal`. */
  orientation?: CarouselOrientation;
  /** Seamless infinite wrap. Default `false`. */
  loop?: boolean;
  /** Auto-advance slides. Default `false`. */
  autoPlay?: boolean;
  /** Autoplay interval in ms. Default `3000`. */
  autoPlayInterval?: number;
  /** Slide height in px (required by the engine). Default `200`. */
  height?: number;
  className?: string;
  /** Fires when the snapped slide changes. */
  onIndexChange?: (index: number) => void;
  children: ReactNode;
}

export function Carousel({
  orientation = 'horizontal',
  loop = false,
  autoPlay = false,
  autoPlayInterval = 3000,
  height = 200,
  className,
  onIndexChange,
  children,
}: CarouselProps) {
  const carouselRef = useRef<ICarouselInstance | null>(null);
  const [width, setWidthState] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [itemCount, setItemCount] = useState(0);

  const setWidth = (w: number) =>
    setWidthState((prev) => (prev === w ? prev : w));

  const value: CarouselContextValue = {
    carouselRef,
    orientation,
    loop,
    autoPlay,
    autoPlayInterval,
    height,
    width,
    setWidth,
    selectedIndex,
    setSelectedIndex,
    itemCount,
    setItemCount,
    canScrollPrev: loop || selectedIndex > 0,
    canScrollNext: loop || selectedIndex < itemCount - 1,
    onIndexChange,
  };

  return (
    <CarouselContext.Provider value={value}>
      <View className={cn('relative flex w-full flex-col', className)}>
        {children}
      </View>
    </CarouselContext.Provider>
  );
}

/* -------------------------------------------------------------------------- */
/* CarouselContent (the engine)                                                */
/* -------------------------------------------------------------------------- */

export interface CarouselContentProps {
  className?: string;
  children: ReactNode;
}

export function CarouselContent({ className, children }: CarouselContentProps) {
  const {
    carouselRef,
    orientation,
    loop,
    autoPlay,
    autoPlayInterval,
    height,
    width,
    setWidth,
    setItemCount,
    setSelectedIndex,
    onIndexChange,
  } = useCarousel();

  const items = Children.toArray(children) as ReactElement[];
  const vertical = orientation === 'vertical';

  useEffect(() => {
    setItemCount(items.length);
  }, [items.length, setItemCount]);

  const onLayout = (e: LayoutChangeEvent) =>
    setWidth(e.nativeEvent.layout.width);

  return (
    <View className={cn('relative w-full', className)} onLayout={onLayout}>
      {width > 0 ? (
        <ReanimatedCarousel
          ref={carouselRef}
          autoPlay={autoPlay}
          autoPlayInterval={autoPlayInterval}
          data={items}
          height={height}
          loop={loop}
          pagingEnabled
          renderItem={({ index }) => items[index]}
          vertical={vertical}
          width={width}
          onSnapToItem={(index) => {
            setSelectedIndex(index);
            onIndexChange?.(index);
          }}
        />
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* CarouselItem (one slide)                                                    */
/* -------------------------------------------------------------------------- */

export interface CarouselItemProps {
  className?: string;
  children: ReactNode;
}

export function CarouselItem({ className, children }: CarouselItemProps) {
  // The engine sizes the slot; the item just fills it.
  return (
    <View className={cn('relative flex h-full w-full', className)}>
      {children}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* CarouselPrevious / CarouselNext                                             */
/* -------------------------------------------------------------------------- */

export interface CarouselControlProps {
  className?: string;
}

export function CarouselPrevious({ className }: CarouselControlProps) {
  const { carouselRef, canScrollPrev } = useCarousel();
  return (
    <Button
      className={className}
      icon={ChevronLeft}
      size="icon-sm"
      status={canScrollPrev ? 'default' : 'disabled'}
      variant="secondary"
      onPress={() => carouselRef.current?.prev()}
    />
  );
}

export function CarouselNext({ className }: CarouselControlProps) {
  const { carouselRef, canScrollNext } = useCarousel();
  return (
    <Button
      className={className}
      icon={ChevronRight}
      size="icon-sm"
      status={canScrollNext ? 'default' : 'disabled'}
      variant="secondary"
      onPress={() => carouselRef.current?.next()}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* CarouselDots (pagination)                                                   */
/* -------------------------------------------------------------------------- */

export function CarouselDots({ className }: CarouselControlProps) {
  const { carouselRef, itemCount, selectedIndex } = useCarousel();
  return (
    <View
      className={cn(
        'flex w-full flex-row items-center justify-center gap-space-8',
        className,
      )}
    >
      {Array.from({ length: itemCount }).map((_, index) => (
        <Pressable
          key={index}
          accessibilityRole="button"
          className={cn(
            'h-space-8 rounded-pill',
            index === selectedIndex
              ? 'w-space-24 bg-brand-accent'
              : 'w-space-8 bg-border-strong',
          )}
          onPress={() =>
            carouselRef.current?.scrollTo({ index, animated: true })
          }
        />
      ))}
    </View>
  );
}
