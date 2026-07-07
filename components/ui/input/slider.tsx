import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  Text,
  View,
  type ViewProps,
} from 'react-native';

export type SliderVariant = 'save' | 'borrow';

const trackFillClasses: Record<SliderVariant, string> = {
  save: 'bg-flow-save-teal',
  borrow: 'bg-flow-borrow-slate',
};

const trackBgClasses: Record<SliderVariant, string> = {
  save: 'bg-flow-save-tint',
  borrow: 'bg-flow-borrow-tint',
};

const trackLabelClasses: Record<SliderVariant, string> = {
  save: 'text-flow-save-teal',
  borrow: 'text-flow-borrow-slate',
};

const THUMB_SIZE = 24;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function snapToStep(value: number, min: number, step: number) {
  const steps = Math.round((value - min) / step);
  return min + steps * step;
}

export interface SliderProps extends Omit<ViewProps, 'children'> {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  variant?: SliderVariant;
  minLabel?: string;
  maxLabel?: string;
  disabled?: boolean;
  className?: string;
}

/** BM Design `Slider` — draggable thumb with flow-colored track. */
export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  variant = 'save',
  minLabel,
  maxLabel,
  disabled = false,
  className,
  ...viewProps
}: SliderProps) {
  const trackWidthRef = useRef(0);
  const [trackWidth, setTrackWidth] = useState(0);

  const ratio = useMemo(() => {
    if (max === min) return 0;
    return clamp((value - min) / (max - min), 0, 1);
  }, [max, min, value]);

  const updateFromX = useCallback(
    (x: number) => {
      const width = trackWidthRef.current;
      if (width <= 0) return;

      const nextRatio = clamp(x / width, 0, 1);
      const raw = min + nextRatio * (max - min);
      const snapped = snapToStep(raw, min, step);
      onValueChange(clamp(snapped, min, max));
    },
    [max, min, onValueChange, step],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onPanResponderGrant: (event) => {
          updateFromX(event.nativeEvent.locationX);
        },
        onPanResponderMove: (event) => {
          updateFromX(event.nativeEvent.locationX);
        },
      }),
    [disabled, updateFromX],
  );

  const onTrackLayout = useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    trackWidthRef.current = width;
    setTrackWidth(width);
  }, []);

  const fillWidth = Math.max(0, ratio * trackWidth);
  const thumbLeft = clamp(
    fillWidth - THUMB_SIZE / 2,
    0,
    Math.max(0, trackWidth - THUMB_SIZE),
  );

  return (
    <View className={cn('w-full gap-space-8', className)} {...viewProps}>
      <View
        className={cn(
          'relative h-2 justify-center rounded-pill',
          trackBgClasses[variant],
          disabled && 'opacity-50',
        )}
        onLayout={onTrackLayout}
        {...panResponder.panHandlers}
      >
        <View
          className={cn(
            'absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-pill',
            trackFillClasses[variant],
          )}
          style={{ width: fillWidth }}
        />
        <View
          className="absolute top-1/2 size-6 -translate-y-1/2 rounded-full bg-neutrals-white shadow-card"
          style={{ left: thumbLeft }}
        />
      </View>

      {minLabel || maxLabel ? (
        <View className="flex-row items-center justify-between">
          {minLabel ? (
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: trackLabelClasses[variant],
              })}
            >
              {minLabel}
            </Text>
          ) : (
            <View />
          )}
          {maxLabel ? (
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: trackLabelClasses[variant],
              })}
            >
              {maxLabel}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
