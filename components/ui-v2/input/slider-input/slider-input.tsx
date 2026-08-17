import { cn } from '@/lib/utils';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  PanResponder,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewProps,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export type SliderInputWidthStyle = 'fit' | 'fill' | 'fixed';
export type SliderInputFixedWidth = 'space-64' | 'space-96';

export interface SliderInputProps extends Omit<
  ViewProps,
  'children' | 'className' | 'style'
> {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /**
   * Invisible snap targets. When set, dragging settles on the nearest point
   * instead of the raw `step` grid — nudges the user toward preferred values.
   */
  snapPoints?: number[];
  widthStyle?: SliderInputWidthStyle;
  fixedWidth?: SliderInputFixedWidth;
  disabled?: boolean;
  label?: ReactNode;
  showValue?: boolean;
  /** Callout riding above the thumb, showing the value being dragged. */
  showThumbBubble?: boolean;
  minLabel?: ReactNode;
  maxLabel?: ReactNode;
  formatValue?: (value: number) => ReactNode;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
  trackClassName?: string;
  fillClassName?: string;
  thumbClassName?: string;
  bubbleClassName?: string;
  bubbleTextClassName?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const THUMB_SIZE = 24;
/** Reserved row above the track so the bubble never has to overflow it. */
const BUBBLE_ROW_HEIGHT = 28;
const CARET_SIZE = 8;
/** Keeps the tail off the bubble's rounded corners. */
const CARET_INSET = 6;
/** Overlap that hides the bubble's bottom border behind the tail. */
const CARET_LIFT = 5;

const fixedWidthClass: Record<SliderInputFixedWidth, string> = {
  'space-64': 'w-16',
  'space-96': 'w-space-96',
};

const widthClass: Record<SliderInputWidthStyle, string> = {
  fit: 'w-fit',
  fill: 'w-full',
  fixed: '',
};

const trackWidthClass: Record<SliderInputWidthStyle, string> = {
  fit: 'w-space-96',
  fill: 'w-full',
  fixed: 'w-full',
};

const labelTextClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

const helperTextClass = cn(
  'font-mulish text-mobile-tertiary-text leading-[150%]',
  'text-text-secondary',
);

const bubbleTextClass =
  'font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary';

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function snapToStep(value: number, min: number, max: number, step: number) {
  const safeStep = step > 0 ? step : 1;
  const steps = Math.round((value - min) / safeStep);
  return clamp(min + steps * safeStep, min, max);
}

function valueToRatio(value: number, min: number, max: number) {
  if (max === min) return 0;
  return clamp((value - min) / (max - min), 0, 1);
}

/** Nearest of `points` to `value`, clamped to range. */
function nearestSnap(
  value: number,
  points: number[],
  min: number,
  max: number,
) {
  let best = clamp(value, min, max);
  let bestDist = Number.POSITIVE_INFINITY;
  for (const point of points) {
    const candidate = clamp(point, min, max);
    const dist = Math.abs(candidate - value);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

/** Thumb centre in track coordinates, for whatever rides along with it. */
function thumbCentreAt(ratio: number, trackWidth: number) {
  'worklet';
  return ratio * Math.max(0, trackWidth - THUMB_SIZE) + THUMB_SIZE / 2;
}

/** Bubble's left edge: centred on the thumb, clamped inside the track. */
function bubbleOffsetAt(
  centre: number,
  trackWidth: number,
  bubbleWidth: number,
) {
  'worklet';
  return Math.min(
    Math.max(0, trackWidth - bubbleWidth),
    Math.max(0, centre - bubbleWidth / 2),
  );
}

function renderText(
  node: ReactNode,
  className: string,
  overrideClassName?: string,
) {
  if (node == null || typeof node === 'boolean') return null;
  if (typeof node === 'string' || typeof node === 'number') {
    return <Text className={cn(className, overrideClassName)}>{node}</Text>;
  }
  return node;
}

export function SliderInput({
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  snapPoints,
  widthStyle = 'fill',
  fixedWidth = 'space-96',
  disabled = false,
  label,
  showValue = true,
  showThumbBubble = false,
  minLabel,
  maxLabel,
  formatValue,
  className,
  labelClassName,
  valueClassName,
  trackClassName,
  fillClassName,
  thumbClassName,
  bubbleClassName,
  bubbleTextClassName,
  accessibilityLabel,
  accessibilityHint,
  testID,
  ...viewProps
}: SliderInputProps) {
  const resolvedMin = Math.min(min, max);
  const resolvedMax = Math.max(min, max);
  const initialValue = defaultValue ?? resolvedMin;
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(
    snapToStep(initialValue, resolvedMin, resolvedMax, step),
  );
  const rawSelected = isControlled ? value : internalValue;
  const selectedValue =
    snapPoints && snapPoints.length > 0
      ? nearestSnap(rawSelected, snapPoints, resolvedMin, resolvedMax)
      : snapToStep(rawSelected, resolvedMin, resolvedMax, step);
  const [trackWidth, setTrackWidth] = useState(0);
  const [bubbleWidth, setBubbleWidth] = useState(0);
  const trackWidthRef = useRef(0);
  const progress = useSharedValue(
    valueToRatio(selectedValue, resolvedMin, resolvedMax),
  );

  useEffect(() => {
    progress.value = withTiming(
      valueToRatio(selectedValue, resolvedMin, resolvedMax),
      { duration: 120 },
    );
  }, [progress, resolvedMax, resolvedMin, selectedValue]);

  const setNextValue = useCallback(
    (nextValue: number) => {
      if (disabled) return;
      // Snap points win over the step grid when provided (invisible steppers).
      const snapped =
        snapPoints && snapPoints.length > 0
          ? nearestSnap(nextValue, snapPoints, resolvedMin, resolvedMax)
          : snapToStep(nextValue, resolvedMin, resolvedMax, step);
      if (!isControlled) setInternalValue(snapped);
      onValueChange?.(snapped);
    },
    [
      disabled,
      isControlled,
      onValueChange,
      resolvedMax,
      resolvedMin,
      snapPoints,
      step,
    ],
  );

  const updateFromX = useCallback(
    (x: number) => {
      const width = trackWidthRef.current;
      if (width <= 0) return;

      const ratio = clamp(x / width, 0, 1);
      setNextValue(resolvedMin + ratio * (resolvedMax - resolvedMin));
    },
    [resolvedMax, resolvedMin, setNextValue],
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

  const onBubbleLayout = useCallback((event: LayoutChangeEvent) => {
    setBubbleWidth(event.nativeEvent.layout.width);
  }, []);

  const fillStyle = useAnimatedStyle(() => ({
    width: progress.value * trackWidth,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: progress.value * Math.max(0, trackWidth - THUMB_SIZE),
      },
    ],
  }));

  // Centred on the thumb, then held inside the track so the ends stay readable.
  // Hidden until measured, otherwise it flashes at the left edge on first paint.
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: bubbleWidth > 0 && trackWidth > 0 ? 1 : 0,
    transform: [
      {
        translateX: bubbleOffsetAt(
          thumbCentreAt(progress.value, trackWidth),
          trackWidth,
          bubbleWidth,
        ),
      },
    ],
  }));

  // Once the bubble is pinned to an end it stops tracking the thumb, so the
  // tail slides within it to keep pointing at the value it belongs to.
  const caretStyle = useAnimatedStyle(() => {
    const centre = thumbCentreAt(progress.value, trackWidth);
    const offset = bubbleOffsetAt(centre, trackWidth, bubbleWidth);
    const maxCaret = Math.max(
      CARET_INSET,
      bubbleWidth - CARET_SIZE - CARET_INSET,
    );

    return {
      transform: [
        {
          translateX: Math.min(
            maxCaret,
            Math.max(CARET_INSET, centre - offset - CARET_SIZE / 2),
          ),
        },
        // Rotation lives here, not in a class: a style transform replaces the
        // className one outright rather than merging with it.
        { rotate: '45deg' },
      ],
    };
  });

  const renderedValue = formatValue
    ? formatValue(selectedValue)
    : selectedValue;
  const rootWidthClass =
    widthStyle === 'fixed'
      ? fixedWidthClass[fixedWidth]
      : widthClass[widthStyle];

  return (
    <View
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="adjustable"
      accessibilityState={{ disabled }}
      accessibilityValue={{ text: String(selectedValue) }}
      className={cn(
        'relative flex gap-1',
        rootWidthClass,
        disabled && 'opacity-50',
        className,
      )}
      testID={testID}
      {...viewProps}
    >
      {label || showValue ? (
        <View className="flex flex-row items-center justify-between gap-3">
          {renderText(label, labelTextClass, labelClassName)}
          {showValue
            ? renderText(renderedValue, helperTextClass, valueClassName)
            : null}
        </View>
      ) : null}

      {showThumbBubble ? (
        <View
          accessibilityElementsHidden
          className={cn('relative -mb-1', trackWidthClass[widthStyle])}
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={{ height: BUBBLE_ROW_HEIGHT }}
        >
          {/* Layout lives in inline styles, not classes: utility classes do not
              reach an `Animated.View` on web. */}
          <Animated.View
            style={[
              // `alignSelf` matters: an absolute child otherwise stretches to
              // the parent's width and the bubble stops hugging its label.
              {
                position: 'absolute',
                bottom: 0,
                left: 0,
                alignSelf: 'flex-start',
              },
              bubbleStyle,
            ]}
            onLayout={onBubbleLayout}
          >
            <View
              className={cn(
                'rounded-input border border-border-subtle bg-bg-card px-2 py-0.5',
                bubbleClassName,
              )}
            >
              {renderText(renderedValue, bubbleTextClass, bubbleTextClassName)}
            </View>
            <Animated.View
              style={[
                {
                  height: CARET_SIZE,
                  width: CARET_SIZE,
                  marginTop: -CARET_LIFT,
                },
                caretStyle,
              ]}
            >
              <View className="h-full w-full border-b border-r border-border-subtle bg-bg-card" />
            </Animated.View>
          </Animated.View>
        </View>
      ) : null}

      <View
        className={cn(
          'relative flex h-8 justify-center',
          trackWidthClass[widthStyle],
        )}
        onLayout={onTrackLayout}
        pointerEvents={disabled ? 'none' : 'auto'}
        {...panResponder.panHandlers}
      >
        <View className={cn('h-2 rounded-pill bg-bg-elevated', trackClassName)}>
          <Animated.View
            className={cn('h-2 rounded-pill bg-brand-accent', fillClassName)}
            style={fillStyle}
          />
        </View>

        <Animated.View
          className={cn(
            'absolute h-6 w-6 rounded-full bg-brand-secondary shadow-card',
            disabled && 'bg-bg-elevated',
            thumbClassName,
          )}
          style={thumbStyle}
        />
      </View>

      {minLabel || maxLabel ? (
        <View className="flex flex-row items-center justify-between gap-3">
          {renderText(minLabel ?? resolvedMin, helperTextClass)}
          {renderText(maxLabel ?? resolvedMax, helperTextClass)}
        </View>
      ) : null}
    </View>
  );
}
