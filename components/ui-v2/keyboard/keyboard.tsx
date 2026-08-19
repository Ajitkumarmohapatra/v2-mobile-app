import { cssInterop } from 'nativewind';
import {
  KeyboardAvoidingView as BaseKeyboardAvoidingView,
  KeyboardAwareScrollView as BaseKeyboardAwareScrollView,
} from 'react-native-keyboard-controller';

/** `ScrollView` that keeps the focused input above the keyboard. */
export const KeyboardAwareScrollView = cssInterop(BaseKeyboardAwareScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});

/**
 * Keyboard-avoiding box for a surface in the app's own window.
 *
 * Not for anything inside a `Modal` — use {@link useKeyboardInset} there.
 * This component does not read the keyboard provider each frame: it seeds a
 * private copy of height and progress on mount and moves it afterwards only on
 * keyboard *movement* events. A `Modal` is its own native window, so a surface
 * that mounts while the screen behind it still has a keyboard up seeds that
 * copy at "keyboard open", and the modal's window never reports a movement for
 * a keyboard that was never inside it — the copy stays latched open and the box
 * keeps a keyboard's worth of padding that nothing will ever clear.
 */
export const KeyboardAvoidingView = cssInterop(BaseKeyboardAvoidingView, {
  className: 'style',
});
