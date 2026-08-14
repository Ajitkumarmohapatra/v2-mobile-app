import { BackdropBlur } from '@/components/ui-v2/backdrop-blur';
import { KeyboardAvoidingView } from '@/components/ui-v2/keyboard';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

/* -------------------------------------------------------------------------- */
/* Variants                                                                    */
/* -------------------------------------------------------------------------- */

/** The bottom sheet surface. Full width, content-height, capped by maxHeight. */
const sheetVariants = cva('relative flex w-full flex-col', {
  variants: {
    maxHeight: {
      fit: 'max-h-drawer',
      'screen-sm': 'max-h-[45%]',
      'screen-md': 'max-h-[70%]',
      'screen-lg': 'max-h-[88%]',
      custom: 'max-h-drawer',
    },
    // Top corners only — it sits flush against the bottom edge.
    radius: {
      sm: 'rounded-t-[0.5rem]',
      md: 'rounded-t-[0.75rem]',
      lg: 'rounded-t-[1rem]',
      xl: 'rounded-t-[1.25rem]',
      '2xl': 'rounded-t-large-card',
      custom: '',
    },
    variant: {
      default: 'bg-bg-card',
      elevated: 'bg-bg-elevated',
      outline: 'border border-border bg-bg-card',
      custom: '',
    },
    // `shadow-*` = iOS box-shadow; `[elevation:*]` = Android.
    shadow: {
      none: '',
      sm: 'shadow-card [elevation:4]',
      md: 'shadow-card [elevation:8]',
      lg: 'shadow-modal [elevation:16]',
    },
  },
  defaultVariants: {
    maxHeight: 'screen-md',
    radius: '2xl',
    variant: 'default',
    shadow: 'lg',
  },
});

type SheetVariantProps = VariantProps<typeof sheetVariants>;

/** Padding lives on the inner container so a scrollable body fills the sheet. */
export type DrawerPadding = 'none' | 'sm' | 'md' | 'lg' | 'custom';
const paddingClass: Record<DrawerPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
  custom: '',
};

/**
 * Backdrop and sheet are animated independently, and only the sheet ever moves.
 *
 * A single shared timeline is what made the whole screen look like it slid up:
 * the overlay arrived with the sheet, so the dimming edge travelled with it.
 * The overlay now snaps in over one or two frames and stays put, and the sheet
 * translates underneath it.
 */
export type DrawerAnimationDuration = 'fast' | 'normal' | 'slow';

/** Sheet slide-up. Eased out, so it decelerates into place. */
const SHEET_IN_MS: Record<DrawerAnimationDuration, number> = {
  fast: 180,
  normal: 260,
  slow: 400,
};
/** Sheet slide-down. Slightly quicker than the entrance, as dismissals read. */
const SHEET_OUT_MS: Record<DrawerAnimationDuration, number> = {
  fast: 140,
  normal: 200,
  slow: 300,
};

/** Backdrop fade-in. Short enough to read as instant, long enough not to snap. */
const BACKDROP_IN_MS = 110;
/** Backdrop fade-out, held until the sheet is well clear so nothing flashes. */
const BACKDROP_OUT_MS = 160;
const BACKDROP_OUT_DELAY_MS = 80;

/** Fallback offscreen offset (px) until the sheet height is measured. */
const OFFSCREEN_FALLBACK = 800;
/** Swipe-down distance (px) past which the drawer dismisses. */
const DISMISS_DISTANCE = 80;
/** Swipe-down velocity past which the drawer dismisses. */
const DISMISS_VELOCITY = 800;

/* -------------------------------------------------------------------------- */
/* Props                                                                       */
/* -------------------------------------------------------------------------- */

export interface DrawerProps {
  /** Controlled visibility. */
  open: boolean;
  /** Requested close (backdrop / hardware back / swipe). Safe to omit. */
  onClose?: () => void;
  children: ReactNode;
  /** Sheet surface overrides. */
  className?: string;
  /** Inner content-wrapper overrides. */
  contentClassName?: string;
  /** Backdrop overlay overrides. */
  backdropClassName?: string;
  /** Blur layer overrides. */
  blurClassName?: string;
  maxHeight?: SheetVariantProps['maxHeight'];
  radius?: SheetVariantProps['radius'];
  padding?: DrawerPadding;
  shadow?: SheetVariantProps['shadow'];
  variant?: SheetVariantProps['variant'];
  /** Show the grab handle. Default `true`. */
  showHandle?: boolean;
  /** Drag the handle down to dismiss. Default `true`. */
  swipeToClose?: boolean;
  /** Backdrop press closes. Default `true`. */
  closeOnBackdropPress?: boolean;
  /** Android hardware back closes. Default `true`. */
  closeOnHardwareBackPress?: boolean;
  /** Lift the sheet onto the keyboard's top edge. Default `true`. */
  keyboardAvoiding?: boolean;
  /** Scroll long content inside the sheet. Default `true`. */
  scrollable?: boolean;
  /** Global dismissal switch. Default `true`. */
  dismissable?: boolean;
  /**
   * Pad the content past the bottom safe area. Default `true`. Turn off when
   * the sheet applies its own inset-aware padding.
   */
  safeArea?: boolean;
  /** Blur strength behind the sheet. `0` disables the blur layer. */
  blurIntensity?: number;
  animationDuration?: DrawerAnimationDuration;
  accessibilityLabel?: string;
  testID?: string;
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function Drawer({
  open,
  onClose,
  children,
  className,
  contentClassName,
  backdropClassName,
  blurClassName,
  maxHeight = 'screen-md',
  radius = '2xl',
  padding = 'md',
  shadow = 'lg',
  variant = 'default',
  showHandle = true,
  swipeToClose = true,
  closeOnBackdropPress = true,
  closeOnHardwareBackPress = true,
  keyboardAvoiding = true,
  scrollable = true,
  dismissable = true,
  safeArea = true,
  blurIntensity = 10,
  animationDuration = 'normal',
  accessibilityLabel,
  testID,
}: DrawerProps) {
  const slideInMs = SHEET_IN_MS[animationDuration];
  const slideOutMs = SHEET_OUT_MS[animationDuration];
  const exitMs = Math.max(slideOutMs, BACKDROP_OUT_DELAY_MS + BACKDROP_OUT_MS);

  // `mounted` keeps the Modal alive through the slide-out; the drawer stays
  // fully controlled by `open`. Open/close is driven by shared values so it
  // runs on web + iOS + Android (Reanimated layout presets no-op in Modals).
  const [mounted, setMounted] = useState(open);
  // The slide can only start once the sheet's own height is known — animating
  // against the fallback offset first is what made the first open jump.
  const [measured, setMeasured] = useState(false);
  const backdropOpacity = useSharedValue(open ? 1 : 0);
  const slide = useSharedValue(open ? 1 : 0);
  const drag = useSharedValue(0);
  const sheetHeight = useSharedValue(OFFSCREEN_FALLBACK);

  useEffect(() => {
    if (open) {
      setMounted(true);
      // Independent of the sheet, and never delayed by it: the dimming is what
      // tells the user the screen behind is no longer live.
      backdropOpacity.value = withTiming(1, {
        duration: BACKDROP_IN_MS,
        easing: Easing.out(Easing.quad),
      });
      // Held offscreen until the layout pass reports a height. The sheet is
      // already past the bottom edge at `slide === 0`, so nothing shows.
      if (measured) {
        slide.value = withTiming(1, {
          duration: slideInMs,
          easing: Easing.out(Easing.cubic),
        });
      }
      return;
    }

    drag.value = withTiming(0, { duration: slideOutMs });
    slide.value = withTiming(0, {
      duration: slideOutMs,
      easing: Easing.in(Easing.cubic),
    });
    // Fades only once the sheet is clear, so the backdrop never uncovers the
    // screen while the sheet is still crossing it.
    backdropOpacity.value = withDelay(
      BACKDROP_OUT_DELAY_MS,
      withTiming(0, { duration: BACKDROP_OUT_MS, easing: Easing.linear }),
    );
    const timer = setTimeout(() => setMounted(false), exitMs + 40);
    return () => clearTimeout(timer);
  }, [
    backdropOpacity,
    drag,
    exitMs,
    measured,
    open,
    slide,
    slideInMs,
    slideOutMs,
  ]);

  const canDismissBackdrop = dismissable && closeOnBackdropPress;
  const canDismissBack = dismissable && closeOnHardwareBackPress;
  const swipeEnabled = dismissable && swipeToClose;

  const requestBackdropClose = () => {
    if (canDismissBackdrop) onClose?.();
  };
  const requestHardwareBackClose = () => {
    if (canDismissBack) onClose?.();
  };
  const requestSwipeClose = () => {
    if (dismissable) onClose?.();
  };

  const onSheetLayout = (e: LayoutChangeEvent) => {
    const height = e.nativeEvent.layout.height;
    if (height <= 0) return;
    sheetHeight.value = height;
    if (!measured) setMeasured(true);
  };

  // Drag the handle downward; release past a threshold to dismiss.
  const panGesture = Gesture.Pan()
    .enabled(swipeEnabled)
    .onUpdate((e) => {
      drag.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      const dismiss =
        drag.value > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY;
      if (dismiss) runOnJS(requestSwipeClose)();
      drag.value = withTiming(0, { duration: 150 });
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  // Slide up from below plus any live drag offset. The backdrop is not part of
  // this transform — it is a fixed, full-screen layer underneath.
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: drag.value + (1 - slide.value) * sheetHeight.value },
    ],
  }));

  const scrim = (
    <Pressable
      accessibilityLabel={canDismissBackdrop ? 'Close drawer' : undefined}
      accessibilityRole={canDismissBackdrop ? 'button' : undefined}
      className={cn('absolute inset-0 bg-black/25', backdropClassName)}
      disabled={!canDismissBackdrop}
      importantForAccessibility={
        canDismissBackdrop ? 'yes' : 'no-hide-descendants'
      }
      onPress={requestBackdropClose}
    />
  );

  const handle = showHandle ? (
    <View className="flex w-full flex-col items-center py-2">
      <View className="h-1 w-[2.5rem] rounded-pill bg-border-strong" />
    </View>
  ) : null;

  /*
    A plain `ScrollView`, deliberately.

    The sheet is already lifted clear of the keyboard by the one
    `KeyboardAvoidingView` below, and its `maxHeight` resolves against the
    shrunken box, so every field inside it is above the keyboard by
    construction. A keyboard-aware scroller in here would be a second
    compensator on the same axis: it pads its content by the keyboard height
    that the sheet has *already* moved out from under (dead space at the bottom
    of the sheet), and it scrolls to the focused input using window-absolute
    coordinates that the avoiding view is moving underneath it frame by frame.
  */
  const body = scrollable ? (
    <ScrollView
      className="min-h-0 w-full shrink"
      contentContainerClassName={cn(
        'flex flex-col',
        paddingClass[padding],
        contentClassName,
      )}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      className={cn(
        'flex min-h-0 w-full shrink flex-col',
        paddingClass[padding],
        contentClassName,
      )}
      onStartShouldSetResponder={() => true}
    >
      {children}
    </View>
  );

  return (
    <Modal
      animationType="none"
      transparent
      presentationStyle="overFullScreen"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      visible={mounted}
      onRequestClose={requestHardwareBackClose}
    >
      {/*
        No nested `KeyboardProvider` here, deliberately.

        A Modal is its own window, and the root provider does reach into it:
        `ModalAttachedWatcher` picks up the Modal's show event, attaches to the
        sheet's own window and republishes those frames through the root
        provider's view. A second provider in here does not add that — it takes
        it away. Both watchers claim the same single-slot
        `dialog.setOnDismissListener`, the nested one registers last and wins,
        and the root's dismiss handler — the one that lifts the `suspend(true)`
        put on the root callback when the sheet opened — never runs. The root
        provider stays suspended for the life of the screen, so every
        compensator under it silently freezes: `KeyboardAwareScrollView` stops
        padding, `KeyboardStickyFooter` stops translating, and a form behind a
        dismissed sheet can no longer be scrolled out from under the keyboard.
      */}
      <View
        className="absolute inset-0 flex flex-col"
        pointerEvents={open ? 'box-none' : 'none'}
        testID={testID}
      >
        {/* Fixed full-screen layer: the dark scrim sits inside the blur. Opacity only. */}
        <Animated.View
          className="absolute inset-0"
          pointerEvents="box-none"
          style={backdropStyle}
        >
          {blurIntensity > 0 ? (
            <BackdropBlur
              className={cn('absolute inset-0', blurClassName)}
              intensity={blurIntensity}
            >
              {scrim}
            </BackdropBlur>
          ) : (
            scrim
          )}
        </Animated.View>

        {/* Bottom-anchored, keyboard-aware positioning layer. `padding` (not
              a sticky translate) so the sheet's `maxHeight` percentage resolves
              against the shrunken box and a tall sheet cannot run off the top. */}
        <KeyboardAvoidingView
          behavior="padding"
          className="absolute inset-0 flex flex-col justify-end"
          enabled={keyboardAvoiding}
          pointerEvents="box-none"
        >
          <Animated.View
            accessibilityLabel={accessibilityLabel}
            accessibilityViewIsModal
            aria-modal
            className={cn(
              sheetVariants({ maxHeight, radius, variant, shadow }),
              className,
            )}
            style={sheetStyle}
            onLayout={onSheetLayout}
          >
            {/* Only the handle drags — keeps body scroll/press intact. */}
            {handle ? (
              <GestureDetector gesture={panGesture}>{handle}</GestureDetector>
            ) : null}
            {safeArea ? (
              <SafeAreaView
                className="flex min-h-0 w-full shrink flex-col"
                edges={['bottom', 'left', 'right']}
              >
                {body}
              </SafeAreaView>
            ) : (
              body
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
