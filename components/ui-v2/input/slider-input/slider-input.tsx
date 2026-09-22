import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { haptics } from '@/lib/feedback/haptics';
import { cn } from '@/lib/utils';
import { Minus, Plus } from 'lucide-react-native';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewProps,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import {
  bubbleOffsetAt,
  buildPoints,
  buildTicks,
  computeGapRatio,
  snapValue,
  stepFrom,
  thumbCentreAt,
  travelAt,
  valueAtX,
  valueToRatio,
  type SliderGeometry,
} from './slider-input-utils';
import {
  bubbleTextClass,
  fixedWidthClass,
  helperTextClass,
  labelTextClass,
  sliderMetrics,
  sliderThumbShadowClass,
  sliderTone,
  trackWidthClass,
  widthClass,
  type SliderInputFixedWidth,
  type SliderInputSize,
  type SliderInputTone,
  type SliderInputVariant,
  type SliderInputWidthStyle,
  type SliderMetrics,
} from './slider-input-variants';

export type {
  SliderInputFixedWidth,
  SliderInputSize,
  SliderInputTone,
  SliderInputVariant,
  SliderInputWidthStyle,
};

/** When the bubble is on screen. `dragging` reveals it under the finger. */
export type SliderBubbleVisibility = 'always' | 'dragging';

export interface SliderInputProps extends Omit<
  ViewProps,
  'children' | 'className' | 'style'
> {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;

  onSlidingStart?: (value: number) => void;

  onSlidingComplete?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;

  snapPoints?: number[];
  size?: SliderInputSize;
  variant?: SliderInputVariant;
  tone?: SliderInputTone;
  widthStyle?: SliderInputWidthStyle;
  fixedWidth?: SliderInputFixedWidth;
  disabled?: boolean;
  label?: ReactNode;
  showValue?: boolean;
  showThumbBubble?: boolean;
  bubbleVisibility?: SliderBubbleVisibility;

  showTicks?: boolean;

  tickValues?: number[];

  showSteppers?: boolean;

  stepperStep?: number;

  hapticFeedback?: boolean;
  minLabel?: ReactNode;
  maxLabel?: ReactNode;
  formatValue?: (value: number) => ReactNode;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
  trackClassName?: string;
  fillClassName?: string;
  thumbClassName?: string;
  tickClassName?: string;
  bubbleClassName?: string;
  bubbleTextClassName?: string;
  stepperClassName?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const CARET_SIZE = 8;

const CARET_INSET = 6;

const CARET_LIFT = 5;

const DRAG_SPRING = {
  damping: 26,
  stiffness: 420,
  mass: 0.6,
  overshootClamping: true,
} as const;

const SETTLE_SPRING = { damping: 18, stiffness: 220, mass: 0.7 } as const;

const PRESS_SPRING = { damping: 15, stiffness: 260, mass: 0.5 } as const;

const SNAP_GLIDE_PX = 8;

const HAPTIC_INTERVAL_MS = 40;

const HOLD_DELAY_MS = 320;
const HOLD_MIN_MS = 45;
const HOLD_DECAY = 0.72;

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

function textOf(node: ReactNode, fallback: number) {
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  return String(fallback);
}

/**
 * One tick per stop while dragging, a firmer one on reaching either end, and
 * nothing at all in between. The throttle and the last edge reached are
 * remembered between calls, so neither belongs in render.
 */
function useSliderHaptics(
  enabled: boolean,
  lowestStop: number,
  highestStop: number,
): (value: number) => void {
  const lastHapticAt = useRef(0);
  const lastEdge = useRef<number | null>(null);

  return useCallback(
    (value: number) => {
      if (!enabled) return;
      const atEdge = value === lowestStop || value === highestStop;
      if (!atEdge) lastEdge.current = null;

      if (atEdge && lastEdge.current !== value) {
        lastEdge.current = value;
        lastHapticAt.current = Date.now();
        haptics.confirm();
        return;
      }
      if (atEdge) return;

      const now = Date.now();
      if (now - lastHapticAt.current < HAPTIC_INTERVAL_MS) return;
      lastHapticAt.current = now;
      haptics.selection();
    },
    [enabled, highestStop, lowestStop],
  );
}

export function SliderInput({
  value,
  defaultValue,
  onValueChange,
  onSlidingStart,
  onSlidingComplete,
  min = 0,
  max = 100,
  step = 1,
  snapPoints,
  size = 'md',
  variant = 'default',
  tone = 'accent',
  widthStyle = 'fill',
  fixedWidth = 'space-96',
  disabled = false,
  label,
  showValue = true,
  showThumbBubble = false,
  bubbleVisibility = 'always',
  showTicks = false,
  tickValues,
  showSteppers = false,
  stepperStep,
  hapticFeedback = true,
  minLabel,
  maxLabel,
  formatValue,
  className,
  labelClassName,
  valueClassName,
  trackClassName,
  fillClassName,
  thumbClassName,
  tickClassName,
  bubbleClassName,
  bubbleTextClassName,
  stepperClassName,
  accessibilityLabel,
  accessibilityHint,
  testID,
  ...viewProps
}: SliderInputProps) {
  const resolvedMin = Math.min(min, max);
  const resolvedMax = Math.max(min, max);
  const metrics = sliderMetrics(variant, size);
  const toneClass = sliderTone(tone, variant);

  const pointsKey = snapPoints ? snapPoints.join(',') : '';
  const geometry = useMemo<SliderGeometry>(() => {
    const points = buildPoints(snapPoints, resolvedMin, resolvedMax);
    return {
      min: resolvedMin,
      max: resolvedMax,
      step,
      points,
      thumbWidth: metrics.thumbWidth,
      railInset: metrics.railInset,
      gapRatio: computeGapRatio(points, resolvedMin, resolvedMax, step),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    metrics.railInset,
    metrics.thumbWidth,
    pointsKey,
    resolvedMax,
    resolvedMin,
    step,
  ]);

  const lowestStop =
    geometry.points.length > 0 ? geometry.points[0] : resolvedMin;
  const highestStop =
    geometry.points.length > 0
      ? geometry.points[geometry.points.length - 1]
      : resolvedMax;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(() =>
    snapValue(defaultValue ?? resolvedMin, geometry),
  );
  const rawSelected = isControlled ? value : internalValue;
  const selectedValue = snapValue(rawSelected, geometry);

  const progress = useSharedValue(valueToRatio(selectedValue, geometry));
  /** Last value handed to JS. Also the source of truth for stepper nudges. */
  const committed = useSharedValue(selectedValue);
  const trackWidth = useSharedValue(0);
  const bubbleWidth = useSharedValue(0);
  const pressed = useSharedValue(0);
  const dragging = useSharedValue(0);
  /** Finger-to-handle-centre offset, so grabbing the handle never makes it leap. */
  const grab = useSharedValue(0);

  // Two renders per drag (start and end), not one per frame: the handle itself
  // is driven by shared values. State rather than a ref so the sync effect
  // below can read it without touching a ref from the gesture's callbacks.
  const [isDragging, setIsDragging] = useState(false);
  const feedbackForValue = useSliderHaptics(
    hapticFeedback,
    lowestStop,
    highestStop,
  );

  /**
   * The value the stepper works from. Mirrors `selectedValue` after every
   * commit, and is advanced by `nudge` itself so a held stepper keeps moving
   * without waiting for a re-render.
   */
  const latest = useRef(selectedValue);
  useLayoutEffect(() => {
    latest.current = selectedValue;
  });

  const commit = useCallback(
    (next: number) => {
      if (disabled) return;
      if (!isControlled) setInternalValue(next);
      onValueChange?.(next);
      feedbackForValue(next);
    },
    [disabled, feedbackForValue, isControlled, onValueChange],
  );

  const startDrag = useCallback(() => {
    setIsDragging(true);
    onSlidingStart?.(committed.get());
  }, [committed, onSlidingStart]);

  const endDrag = useCallback(() => {
    setIsDragging(false);
    onSlidingComplete?.(committed.get());
  }, [committed, onSlidingComplete]);

  const gesture = useMemo(() => {
    const apply = (x: number, settle: boolean) => {
      'worklet';
      const width = trackWidth.get();
      if (width <= 0) return;

      const next = valueAtX(x, width, geometry);
      const target = valueToRatio(next, geometry);
      const gapPx = geometry.gapRatio * travelAt(width, geometry);
      progress.set(
        settle || gapPx >= SNAP_GLIDE_PX
          ? withSpring(target, settle ? SETTLE_SPRING : DRAG_SPRING)
          : target,
      );

      if (next !== committed.get()) {
        committed.set(next);
        runOnJS(commit)(next);
      }
    };

    const pan = Gesture.Pan()
      .enabled(!disabled)
      .activeOffsetX([-5, 5])
      .failOffsetY([-14, 14])
      .onBegin((event) => {
        pressed.set(withSpring(1, PRESS_SPRING));
        const centre = thumbCentreAt(
          progress.get(),
          trackWidth.get(),
          geometry,
        );
        const onThumb =
          Math.abs(event.x - centre) <= Math.max(geometry.thumbWidth, 24);
        grab.set(onThumb ? event.x - centre : 0);
      })
      .onStart((event) => {
        dragging.set(1);
        runOnJS(startDrag)();
        apply(event.x - grab.get(), true);
      })
      .onUpdate((event) => {
        apply(event.x - grab.get(), false);
      })
      .onFinalize(() => {
        pressed.set(withSpring(0, PRESS_SPRING));
        grab.set(0);
        if (dragging.get() === 1) {
          dragging.set(0);
          runOnJS(endDrag)();
        }
      });

    const tap = Gesture.Tap()
      .enabled(!disabled)
      .maxDuration(600)
      .maxDistance(12)
      .onBegin(() => {
        pressed.set(withSpring(1, PRESS_SPRING));
      })
      .onEnd((event, success) => {
        if (success) apply(event.x, true);
      })
      .onFinalize(() => {
        pressed.set(withSpring(0, PRESS_SPRING));
      });

    return Gesture.Race(pan, tap);
  }, [
    commit,
    committed,
    disabled,
    dragging,
    endDrag,
    geometry,
    grab,
    pressed,
    progress,
    startDrag,
    trackWidth,
  ]);

  useEffect(() => {
    if (isDragging) return;
    committed.set(selectedValue);
    progress.set(
      withSpring(valueToRatio(selectedValue, geometry), SETTLE_SPRING),
    );
  }, [committed, geometry, isDragging, progress, selectedValue]);

  useEffect(() => {
    if (!isControlled || value === selectedValue) return;
    onValueChange?.(selectedValue);
  }, [isControlled, onValueChange, selectedValue, value]);

  const onTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      trackWidth.set(event.nativeEvent.layout.width);
    },
    [trackWidth],
  );

  const onBubbleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      bubbleWidth.set(event.nativeEvent.layout.width);
    },
    [bubbleWidth],
  );

  /* ---------------------------------------------------------------------- */
  /* Steppers                                                                */
  /* ---------------------------------------------------------------------- */

  const stepperAmount = stepperStep ?? step;
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didRepeat = useRef(false);

  const nudge = useCallback(
    (direction: 1 | -1) => {
      if (disabled) return;
      const current = latest.current;
      const next = stepFrom(current, geometry, direction, stepperAmount);
      if (next === current) {
        if (hapticFeedback) haptics.warning();
        return;
      }
      latest.current = next;
      commit(next);
    },
    [commit, disabled, geometry, hapticFeedback, stepperAmount],
  );

  const stopHold = useCallback(() => {
    if (!holdTimer.current) return;
    clearTimeout(holdTimer.current);
    holdTimer.current = null;
  }, []);

  const startHold = useCallback(
    (direction: 1 | -1) => {
      didRepeat.current = false;
      let delay = HOLD_DELAY_MS;
      const tick = () => {
        didRepeat.current = true;
        nudge(direction);
        delay = Math.max(HOLD_MIN_MS, delay * HOLD_DECAY);
        holdTimer.current = setTimeout(tick, delay);
      };
      holdTimer.current = setTimeout(tick, delay);
    },
    [nudge],
  );

  useEffect(() => stopHold, [stopHold]);

  /* ---------------------------------------------------------------------- */
  /* Animated styles                                                         */
  /* ---------------------------------------------------------------------- */

  const fillStyle = useAnimatedStyle(() => {
    const width = trackWidth.get();
    const centre =
      width <= 0 ? 0 : thumbCentreAt(progress.get(), width, geometry);
    return { transform: [{ translateX: centre - width }] };
  });

  const thumbStyle = useAnimatedStyle(() => ({
    opacity: trackWidth.get() > 0 ? 1 : 0,
    transform: [
      { translateX: progress.get() * travelAt(trackWidth.get(), geometry) },
      { scale: 1 + pressed.get() * 0.12 },
    ],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: pressed.get() * 0.2,
    transform: [
      { translateX: progress.get() * travelAt(trackWidth.get(), geometry) },
      { scale: 0.6 + pressed.get() * 0.4 },
    ],
  }));

  const alwaysBubble = bubbleVisibility === 'always';

  const bubbleStyle = useAnimatedStyle(() => {
    const width = trackWidth.get();
    const measured = bubbleWidth.get() > 0 && width > 0 ? 1 : 0;
    const reveal = alwaysBubble ? 1 : pressed.get();
    const centre = thumbCentreAt(progress.get(), width, geometry);

    return {
      opacity: measured * reveal,
      transform: [
        { translateX: bubbleOffsetAt(centre, width, bubbleWidth.get()) },
        { translateY: (1 - reveal) * 4 },
        { scale: 0.92 + reveal * 0.08 },
      ],
    };
  });

  const caretStyle = useAnimatedStyle(() => {
    const width = trackWidth.get();
    const centre = thumbCentreAt(progress.get(), width, geometry);
    const offset = bubbleOffsetAt(centre, width, bubbleWidth.get());
    const maxCaret = Math.max(
      CARET_INSET,
      bubbleWidth.get() - CARET_SIZE - CARET_INSET,
    );

    return {
      transform: [
        {
          translateX: Math.min(
            maxCaret,
            Math.max(CARET_INSET, centre - offset - CARET_SIZE / 2),
          ),
        },
        { rotate: '45deg' },
      ],
    };
  });

  /* ---------------------------------------------------------------------- */
  /* Render                                                                  */
  /* ---------------------------------------------------------------------- */

  const ticks = useMemo(
    () => (showTicks ? buildTicks(geometry, tickValues) : []),
    [geometry, showTicks, tickValues],
  );

  const renderedValue = formatValue
    ? formatValue(selectedValue)
    : selectedValue;
  const rootWidthClass =
    widthStyle === 'fixed'
      ? fixedWidthClass[fixedWidth]
      : widthClass[widthStyle];
  const columnWidthClass = trackWidthClass[widthStyle];
  const atMin = selectedValue <= lowestStop;
  const atMax = selectedValue >= highestStop;

  return (
    <View
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="adjustable"
      accessibilityState={{ disabled }}
      accessibilityValue={{
        min: resolvedMin,
        max: resolvedMax,
        now: selectedValue,
        text: textOf(renderedValue, selectedValue),
      }}
      className={cn(
        'relative flex gap-1',
        rootWidthClass,
        disabled && 'opacity-50',
        className,
      )}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') nudge(1);
        if (event.nativeEvent.actionName === 'decrement') nudge(-1);
      }}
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

      <View className="w-full flex-row items-center gap-2">
        {showSteppers ? (
          <StepperButton
            className={stepperClassName}
            direction={-1}
            disabled={disabled || atMin}
            metrics={metrics}
            onHoldEnd={stopHold}
            onHoldStart={startHold}
            onPress={() => {
              if (!didRepeat.current) nudge(-1);
            }}
          />
        ) : null}

        <View className={cn('flex gap-1', columnWidthClass)}>
          {showThumbBubble ? (
            <View
              accessibilityElementsHidden
              className="relative"
              importantForAccessibility="no-hide-descendants"
              pointerEvents="none"
              style={{
                height: metrics.bubbleRowHeight,
                marginBottom: -metrics.bubbleGap,
              }}
            >
              <Animated.View
                style={[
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
                  {renderText(
                    renderedValue,
                    bubbleTextClass,
                    bubbleTextClassName,
                  )}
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

          <GestureDetector gesture={gesture}>
            <View
              className="relative w-full justify-center"
              onLayout={onTrackLayout}
              style={{ height: metrics.rowHeight }}
            >
              <View
                className={cn(
                  'w-full overflow-hidden rounded-pill',
                  toneClass.track,
                  trackClassName,
                )}
                pointerEvents="none"
                style={{ height: metrics.trackHeight }}
              >
                <Animated.View
                  className={cn('rounded-pill', toneClass.fill, fillClassName)}
                  style={[
                    {
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      top: 0,
                    },
                    fillStyle,
                  ]}
                />
              </View>

              {ticks.map((tick) => (
                <SliderTick
                  key={tick}
                  activeClassName={toneClass.tickActive}
                  className={tickClassName}
                  geometry={geometry}
                  metrics={metrics}
                  progress={progress}
                  trackWidth={trackWidth}
                  value={tick}
                />
              ))}

              <Animated.View
                className={cn('rounded-full', toneClass.halo)}
                pointerEvents="none"
                style={[
                  {
                    position: 'absolute',
                    left: metrics.railInset - metrics.haloPadding,
                    top:
                      (metrics.rowHeight - metrics.thumbHeight) / 2 -
                      metrics.haloPadding,
                    width: metrics.thumbWidth + metrics.haloPadding * 2,
                    height: metrics.thumbHeight + metrics.haloPadding * 2,
                  },
                  haloStyle,
                ]}
              />

              <Animated.View
                className={cn(
                  toneClass.thumb,
                  sliderThumbShadowClass[variant],
                  disabled && 'bg-bg-elevated',
                  thumbClassName,
                )}
                pointerEvents="none"
                style={[
                  {
                    position: 'absolute',
                    left: metrics.railInset,
                    top: (metrics.rowHeight - metrics.thumbHeight) / 2,
                    width: metrics.thumbWidth,
                    height: metrics.thumbHeight,
                    borderRadius: metrics.thumbRadius,
                  },
                  thumbStyle,
                ]}
              />
            </View>
          </GestureDetector>

          {minLabel || maxLabel ? (
            <View className="flex flex-row items-center justify-between gap-3">
              {renderText(minLabel ?? resolvedMin, helperTextClass)}
              {renderText(maxLabel ?? resolvedMax, helperTextClass)}
            </View>
          ) : null}
        </View>

        {showSteppers ? (
          <StepperButton
            className={stepperClassName}
            direction={1}
            disabled={disabled || atMax}
            metrics={metrics}
            onHoldEnd={stopHold}
            onHoldStart={startHold}
            onPress={() => {
              if (!didRepeat.current) nudge(1);
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Parts                                                                       */
/* -------------------------------------------------------------------------- */

interface SliderTickProps {
  value: number;
  geometry: SliderGeometry;
  metrics: SliderMetrics;
  progress: SharedValue<number>;
  trackWidth: SharedValue<number>;
  activeClassName: string;
  className?: string;
}

function SliderTick({
  value,
  geometry,
  metrics,
  progress,
  trackWidth,
  activeClassName,
  className,
}: SliderTickProps) {
  const ratio = valueToRatio(value, geometry);

  const positionStyle = useAnimatedStyle(() => ({
    opacity: trackWidth.get() > 0 ? 1 : 0,
    transform: [
      {
        translateX:
          thumbCentreAt(ratio, trackWidth.get(), geometry) -
          metrics.tickSize / 2,
      },
    ],
  }));

  const activeStyle = useAnimatedStyle(() => ({
    opacity: progress.get() >= ratio ? 1 : 0,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: 0,
          top: (metrics.rowHeight - metrics.tickSize) / 2,
          width: metrics.tickSize,
          height: metrics.tickSize,
        },
        positionStyle,
      ]}
    >
      <View className={cn('h-full w-full rounded-full bg-border', className)} />
      <Animated.View
        style={[
          { position: 'absolute', bottom: 0, left: 0, right: 0, top: 0 },
          activeStyle,
        ]}
      >
        <View className={cn('h-full w-full rounded-full', activeClassName)} />
      </Animated.View>
    </Animated.View>
  );
}

interface StepperButtonProps {
  direction: 1 | -1;
  disabled: boolean;
  metrics: SliderMetrics;
  onPress: () => void;
  onHoldStart: (direction: 1 | -1) => void;
  onHoldEnd: () => void;
  className?: string;
}

function StepperButton({
  direction,
  disabled,
  metrics,
  onPress,
  onHoldStart,
  onHoldEnd,
  className,
}: StepperButtonProps) {
  return (
    <Pressable
      accessibilityLabel={direction === 1 ? 'Increase' : 'Decrease'}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={cn(
        'items-center justify-center rounded-full border border-border-subtle bg-bg-card active:opacity-70',
        disabled && 'opacity-40',
        className,
      )}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      onPressIn={() => onHoldStart(direction)}
      onPressOut={onHoldEnd}
      style={{ width: metrics.stepperSize, height: metrics.stepperSize }}
    >
      <NativeWindLucideIcon
        className="text-text-secondary"
        icon={direction === 1 ? Plus : Minus}
        size={metrics.stepperIconSize}
      />
    </Pressable>
  );
}

export const Slider = SliderInput;
