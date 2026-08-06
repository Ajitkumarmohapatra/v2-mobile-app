import { cva, type VariantProps } from 'class-variance-authority';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackdropBlur } from '@/components/ui-v2/backdrop-blur';
import { KeyboardAvoidingView } from '@/components/ui-v2/keyboard';
import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/* Variants                                                                    */
/* -------------------------------------------------------------------------- */

/** Full-screen positioning layer — places the content box. */
const positionVariants = cva('absolute inset-0 flex flex-col px-4', {
  variants: {
    position: {
      center: 'items-center justify-center',
      top: 'items-center justify-start py-18',
      bottom: 'items-center justify-end py-18',
    },
  },
  defaultVariants: { position: 'center' },
});

/** The dialog surface. Height is always content-based; width/max-height capped. */
const contentVariants = cva('relative flex flex-col overflow-hidden', {
  variants: {
    width: {
      sm: 'w-[75%]',
      md: 'w-[85%]',
      lg: 'w-[90%]',
      xl: 'w-[95%]',
      full: 'w-full',
      custom: '',
    },
    maxHeight: {
      fit: '',
      'screen-sm': 'max-h-[45%]',
      'screen-md': 'max-h-[70%]',
      'screen-lg': 'max-h-[88%]',
      custom: '',
    },
    radius: {
      sm: 'rounded-[0.5rem]',
      md: 'rounded-[0.75rem]',
      lg: 'rounded-[1rem]',
      xl: 'rounded-[1.25rem]',
      '2xl': 'rounded-large-card',
      custom: '',
    },
    variant: {
      default: 'bg-bg-card',
      elevated: 'bg-bg-elevated',
      outline: 'border border-border bg-bg-card',
      custom: '',
    },
    // `shadow-*` = iOS box-shadow; `[elevation:*]` = Android (RN-only style
    // prop, set via NativeWind's arbitrary-property syntax — no inline style).
    shadow: {
      none: '',
      sm: 'shadow-card [elevation:4]',
      md: 'shadow-card [elevation:8]',
      lg: 'shadow-modal [elevation:16]',
    },
  },
  defaultVariants: {
    width: 'md',
    maxHeight: 'screen-md',
    radius: '2xl',
    variant: 'default',
    shadow: 'lg',
  },
});

type ContentVariantProps = VariantProps<typeof contentVariants>;

/**
 * Padding is applied to the inner content container (not the surface) so a
 * scrollable body fills the surface edge-to-edge and its padding scrolls.
 */
export type DialogPadding = 'none' | 'sm' | 'md' | 'lg' | 'custom';
const paddingClass: Record<DialogPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
  custom: '',
};

/* -------------------------------------------------------------------------- */
/* Animation                                                                   */
/* -------------------------------------------------------------------------- */

export type DialogAnimation =
  'fade' | 'scale' | 'slide-up' | 'slide-down' | 'none';
export type DialogAnimationDuration = 'fast' | 'normal' | 'slow';

/** Static duration tokens (ms) — the engine needs numbers, not classes. */
const DURATIONS: Record<DialogAnimationDuration, number> = {
  fast: 150,
  normal: 250,
  slow: 400,
};

/** Content slide travel in px (animated value, not layout spacing). */
const SLIDE_OFFSET = 40;

/** Backdrop blur strength on the 0-100 scale `BackdropBlur` takes. */
const BACKDROP_BLUR_INTENSITY = 10;

/* -------------------------------------------------------------------------- */
/* Props                                                                       */
/* -------------------------------------------------------------------------- */

export type DialogPosition = 'center' | 'top' | 'bottom';

export interface DialogProps {
  /** Controlled visibility. */
  open: boolean;
  /** Requested close (backdrop / hardware back / swipe). Safe to omit. */
  onClose?: () => void;
  children: ReactNode;
  /** Outer content-container overrides. */
  className?: string;
  /** Inner content-wrapper overrides. */
  contentClassName?: string;
  /** Backdrop overlay overrides. */
  backdropClassName?: string;
  /** Blur layer overrides. */
  blurClassName?: string;
  width?: ContentVariantProps['width'];
  maxHeight?: ContentVariantProps['maxHeight'];
  position?: DialogPosition;
  radius?: ContentVariantProps['radius'];
  padding?: DialogPadding;
  shadow?: ContentVariantProps['shadow'];
  variant?: ContentVariantProps['variant'];
  /** Backdrop press closes. Default `true`. */
  closeOnBackdropPress?: boolean;
  /** Android hardware back closes. Default `true`. */
  closeOnHardwareBackPress?: boolean;
  /** iOS swipe-dismiss where supported. Default `false`. */
  allowSwipeDismissal?: boolean;
  /** Re-fit the dialog into the space above the keyboard. Default `true`. */
  keyboardAvoiding?: boolean;
  /** Scroll long content inside the surface. Default `false`. */
  scrollable?: boolean;
  /** Global dismissal switch. Default `true`. */
  dismissable?: boolean;
  animation?: DialogAnimation;
  animationDuration?: DialogAnimationDuration;
  accessibilityLabel?: string;
  testID?: string;
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function Dialog({
  open,
  onClose,
  children,
  className,
  contentClassName,
  backdropClassName,
  blurClassName,
  width = 'md',
  maxHeight = 'screen-md',
  position = 'center',
  radius = '2xl',
  padding = 'md',
  shadow = 'lg',
  variant = 'default',
  closeOnBackdropPress = true,
  closeOnHardwareBackPress = true,
  allowSwipeDismissal = false,
  keyboardAvoiding = true,
  scrollable = false,
  dismissable = true,
  animation = 'scale',
  animationDuration = 'normal',
  accessibilityLabel,
  testID,
}: DialogProps) {
  const durationMs = DURATIONS[animationDuration];

  // Open/close is driven by a shared value + `useAnimatedStyle` (works on web,
  // iOS and Android). Reanimated `entering`/`exiting` layout presets are NOT
  // used — they silently no-op on web and inside RN Modals, which left the
  // backdrop stuck at opacity 0. The `mounted` latch keeps the Modal alive
  // through the close animation; the dialog stays fully controlled by `open`.
  const [mounted, setMounted] = useState(open);
  const progress = useSharedValue(open ? 1 : 0);
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (open) {
      setMounted(true);
      progress.value =
        animation === 'none' ? 1 : withTiming(1, { duration: durationMs });
      return;
    }
    if (animation === 'none') {
      progress.value = 0;
      setMounted(false);
      return;
    }
    progress.value = withTiming(0, { duration: durationMs });
    const timer = setTimeout(() => setMounted(false), durationMs + 60);
    return () => clearTimeout(timer);
  }, [open, animation, durationMs, progress]);

  const canDismissBackdrop = dismissable && closeOnBackdropPress;
  const canDismissBack = dismissable && closeOnHardwareBackPress;

  const requestBackdropClose = () => {
    if (canDismissBackdrop) onClose?.();
  };
  const requestHardwareBackClose = () => {
    if (canDismissBack) onClose?.();
  };

  // iOS swipe-to-dismiss: a Pan gesture drives `translateY`; `top` dialogs
  // dismiss upward, all others downward.
  const swipeEnabled =
    Platform.OS === 'ios' && allowSwipeDismissal && dismissable;
  const requestSwipeClose = () => onClose?.();
  const panGesture = Gesture.Pan()
    .enabled(swipeEnabled)
    .onUpdate((e) => {
      translateY.value =
        position === 'top'
          ? Math.min(0, e.translationY)
          : Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      const dismiss =
        Math.abs(translateY.value) > 80 || Math.abs(e.velocityY) > 800;
      if (dismiss) runOnJS(requestSwipeClose)();
      translateY.value = withSpring(0, { damping: 20, stiffness: 200 });
    });

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  const contentStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const ty = translateY.value;
    switch (animation) {
      case 'scale':
        return {
          opacity: p,
          transform: [{ translateY: ty }, { scale: 0.9 + 0.1 * p }],
        };
      case 'slide-up':
        return {
          opacity: p,
          transform: [{ translateY: ty + (1 - p) * SLIDE_OFFSET }],
        };
      case 'slide-down':
        return {
          opacity: p,
          transform: [{ translateY: ty - (1 - p) * SLIDE_OFFSET }],
        };
      case 'fade':
        return { opacity: p, transform: [{ translateY: ty }] };
      default:
        return { opacity: 1, transform: [{ translateY: ty }] };
    }
  });

  return (
    <Modal
      animationType="none"
      transparent
      // iOS: present over the current screen in the SAME window, so the blur
      // layer has the app behind it. See RN Modal `presentationStyle` docs.
      presentationStyle="overFullScreen"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      visible={mounted}
      onRequestClose={requestHardwareBackClose}
    >
      {open ? (
        // A Modal is its own window, which the root provider does not reach
        // into — keyboard frames inside the dialog are only reported if the
        // subtree hosts its own provider.
        <KeyboardProvider>
          <View className="absolute inset-0 flex flex-col" testID={testID}>
            {/* Backdrop: the dark scrim sits inside the blur, so the blur reads
                through it rather than being buried under it. Opacity by progress. */}
            <Animated.View
              className="absolute inset-0"
              pointerEvents="box-none"
              style={backdropStyle}
            >
              <BackdropBlur
                className={cn('absolute inset-0', blurClassName)}
                intensity={BACKDROP_BLUR_INTENSITY}
              >
                <Pressable
                  accessibilityLabel={
                    canDismissBackdrop ? 'Close dialog' : undefined
                  }
                  accessibilityRole={canDismissBackdrop ? 'button' : undefined}
                  className={cn(
                    'absolute inset-0 bg-black/25',
                    backdropClassName,
                  )}
                  disabled={!canDismissBackdrop}
                  importantForAccessibility={
                    canDismissBackdrop ? 'yes' : 'no-hide-descendants'
                  }
                  onPress={requestBackdropClose}
                />
              </BackdropBlur>
            </Animated.View>

            {/* Positioning layer (keyboard-aware, safe-area padded). The box is
                shrunk rather than translated, so a centred dialog re-centres in
                the space left above the keyboard instead of riding its edge. */}
            <KeyboardAvoidingView
              behavior="padding"
              className="absolute inset-0 flex flex-col"
              enabled={keyboardAvoiding}
              pointerEvents="box-none"
            >
              <SafeAreaView
                className={positionVariants({ position })}
                edges={['top', 'bottom', 'left', 'right']}
                pointerEvents="box-none"
              >
                <GestureDetector gesture={panGesture}>
                  <Animated.View
                    accessibilityLabel={accessibilityLabel}
                    accessibilityViewIsModal
                    aria-modal
                    className={cn(
                      contentVariants({
                        width,
                        maxHeight,
                        radius,
                        variant,
                        shadow,
                      }),
                      className,
                    )}
                    style={contentStyle}
                  >
                    {scrollable ? (
                      // The ScrollView is itself a touch responder, so it both
                      // scrolls and absorbs taps (no reach-through to backdrop).
                      //
                      // Plain, not keyboard-aware: the box above is already
                      // shrunk to the space left over the keyboard by the one
                      // `KeyboardAvoidingView`, so a second compensator in here
                      // would pad and scroll against a frame that is moving
                      // underneath it.
                      <ScrollView
                        className="w-full"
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
                      // Absorb taps here (no scroll to break) so a press on the
                      // content never falls through to the backdrop.
                      <View
                        className={cn(
                          'flex w-full flex-col',
                          paddingClass[padding],
                          contentClassName,
                        )}
                        onStartShouldSetResponder={() => true}
                      >
                        {children}
                      </View>
                    )}
                  </Animated.View>
                </GestureDetector>
              </SafeAreaView>
            </KeyboardAvoidingView>
          </View>
        </KeyboardProvider>
      ) : null}
    </Modal>
  );
}
