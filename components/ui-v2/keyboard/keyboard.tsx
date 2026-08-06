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

export const KeyboardAvoidingView = cssInterop(BaseKeyboardAvoidingView, {
  className: 'style',
});
