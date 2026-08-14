import { useCallback, useState } from 'react';
import { useKeyboardHandler } from 'react-native-keyboard-controller';
import { runOnJS } from 'react-native-reanimated';

export interface KeyboardTransition {
  /** `true` from the frame the keyboard starts moving until it comes to rest. */
  moving: boolean;
  /** `true` while a keyboard is on screen, mid-transition included. */
  visible: boolean;
}

const AT_REST: KeyboardTransition = { moving: false, visible: false };

/**
 * Where the keyboard is in its transition, for props that feed a compensator.
 *
 * `KeyboardAwareScrollView`'s `bottomOffset` is the one that matters: it is not
 * inert — every change re-runs the controller's `synchronize()`, an animated
 * `scrollTo` plus a re-registration of the native handlers. One landing inside
 * the keyboard animation is what makes a screen bounce for the length of the
 * transition, so anything measured from live content has to wait for `moving`
 * to clear before it is handed over.
 *
 * `onStart`/`onEnd` also bracket a focus hand-off between two fields, so a
 * footer that re-measures as the caret moves is covered by the same latch.
 */
export function useKeyboardTransition(): KeyboardTransition {
  const [transition, setTransition] = useState<KeyboardTransition>(AT_REST);

  // Same object back when nothing changed: `onStart` fires on every focus
  // hand-off, and a new object each time would re-render every page under it.
  const apply = useCallback((moving: boolean, visible: boolean) => {
    setTransition((current) =>
      current.moving === moving && current.visible === visible
        ? current
        : { moving, visible },
    );
  }, []);

  useKeyboardHandler(
    {
      onStart: () => {
        'worklet';
        // True in both directions: a keyboard on its way out is still on screen.
        runOnJS(apply)(true, true);
      },
      onEnd: (event) => {
        'worklet';
        runOnJS(apply)(false, event.height > 0);
      },
    },
    [apply],
  );

  return transition;
}
