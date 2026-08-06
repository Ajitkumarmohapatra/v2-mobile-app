import { cssInterop } from 'nativewind';
import {
  KeyboardAvoidingView as BaseKeyboardAvoidingView,
  KeyboardAwareScrollView as BaseKeyboardAwareScrollView,
  KeyboardStickyView as BaseKeyboardStickyView,
} from 'react-native-keyboard-controller';

/**
 * NativeWind-aware re-exports of `react-native-keyboard-controller`.
 *
 * The library ships plain RN components, so `className` would be forwarded as a
 * dead prop. `cssInterop` registers the className → style mappings (the same
 * ones NativeWind applies to core `View`/`ScrollView`) and returns components
 * typed with those props.
 *
 * Import keyboard components from here — never from the library directly — so
 * every call site gets the styling contract the rest of `ui-v2` assumes.
 */

/** `ScrollView` that keeps the focused input above the keyboard. */
export const KeyboardAwareScrollView = cssInterop(BaseKeyboardAwareScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});

/** Translates its children in sync with the keyboard, without resizing them. */
export const KeyboardStickyView = cssInterop(BaseKeyboardStickyView, {
  className: 'style',
});

/**
 * Drop-in for RN's `KeyboardAvoidingView`, but frame-synced on both platforms.
 * Prefer {@link KeyboardStickyView} for bottom-anchored bars; this is for
 * containers that must *shrink* (centered dialogs, height-capped sheets).
 */
export const KeyboardAvoidingView = cssInterop(BaseKeyboardAvoidingView, {
  className: 'style',
});
