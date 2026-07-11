import { cva, type VariantProps } from 'class-variance-authority';
import { BlurView } from 'expo-blur';
import { useEffect, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/* Variants                                                                    */
/* -------------------------------------------------------------------------- */

/** The bottom sheet surface. Full width, content-height, capped by maxHeight. */
const sheetVariants = cva('relative flex w-full flex-col overflow-hidden', {
  variants: {
    maxHeight: {
      fit: '',
      'screen-sm': 'max-h-[45%]',
      'screen-md': 'max-h-[70%]',
      'screen-lg': 'max-h-[88%]',
      custom: '',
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
  sm: 'p-space-12',
  md: 'p-space-16',
  lg: 'p-space-24',
  custom: '',
};

export type DrawerAnimationDuration = 'fast' | 'normal' | 'slow';
const DURATIONS: Record<DrawerAnimationDuration, number> = {
  fast: 150,
  normal: 250,
  slow: 400,
};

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
  /** Wrap in KeyboardAvoidingView. Default `true`. */
  keyboardAvoiding?: boolean;
  /** Scroll long content inside the sheet. Default `false`. */
  scrollable?: boolean;
  /** Global dismissal switch. Default `true`. */
  dismissable?: boolean;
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
  scrollable = false,
  dismissable = true,
  animationDuration = 'normal',
  accessibilityLabel,
  testID,
}: DrawerProps) {
  const durationMs = DURATIONS[animationDuration];

  // `mounted` keeps the Modal alive through the slide-out; the drawer stays
  // fully controlled by `open`. Open/close is driven by shared values so it
  // runs on web + iOS + Android (Reanimated layout presets no-op in Modals).
  const [mounted, setMounted] = useState(open);
  const progress = useSharedValue(open ? 1 : 0);
  const drag = useSharedValue(0);
  const sheetHeight = useSharedValue(OFFSCREEN_FALLBACK);

  useEffect(() => {
    if (open) {
      setMounted(true);
      progress.value = withTiming(1, { duration: durationMs });
      return;
    }
    progress.value = withTiming(0, { duration: durationMs });
    const timer = setTimeout(() => setMounted(false), durationMs + 60);
    return () => clearTimeout(timer);
  }, [open, durationMs, progress]);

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
    sheetHeight.value = e.nativeEvent.layout.height;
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

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  // Slide up from below (progress) plus any live drag offset.
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: drag.value + (1 - progress.value) * sheetHeight.value },
    ],
  }));

  const handle = showHandle ? (
    <View className="flex w-full flex-col items-center py-space-8">
      <View className="h-space-4 w-[2.5rem] rounded-pill bg-border-strong" />
    </View>
  ) : null;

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
      {open ? (
        <View className="absolute inset-0 flex flex-col" testID={testID}>
          {/* Backdrop: blur under a dark overlay. Opacity driven by progress. */}
          <Animated.View
            className="absolute inset-0"
            pointerEvents="box-none"
            style={backdropStyle}
          >
            <BlurView
              accessibilityElementsHidden
              className={cn('absolute inset-0', blurClassName)}
              experimentalBlurMethod="dimezisBlurView"
              importantForAccessibility="no-hide-descendants"
              intensity={40}
              tint="dark"
            />
            <Pressable
              accessibilityLabel={
                canDismissBackdrop ? 'Close drawer' : undefined
              }
              accessibilityRole={canDismissBackdrop ? 'button' : undefined}
              className={cn('absolute inset-0 bg-black/25', backdropClassName)}
              disabled={!canDismissBackdrop}
              importantForAccessibility={
                canDismissBackdrop ? 'yes' : 'no-hide-descendants'
              }
              onPress={requestBackdropClose}
            />
          </Animated.View>

          {/* Bottom-anchored, keyboard-aware positioning layer. */}
          <KeyboardAvoidingView
            behavior={
              keyboardAvoiding && Platform.OS === 'ios' ? 'padding' : undefined
            }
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

              <SafeAreaView
                className="flex w-full flex-col"
                edges={['bottom', 'left', 'right']}
              >
                {scrollable ? (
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
              </SafeAreaView>
            </Animated.View>
          </KeyboardAvoidingView>
        </View>
      ) : null}
    </Modal>
  );
}
