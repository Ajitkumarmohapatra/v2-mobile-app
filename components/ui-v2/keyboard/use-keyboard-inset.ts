import { useKeyboardContext } from 'react-native-keyboard-controller';
import { useDerivedValue, type DerivedValue } from 'react-native-reanimated';

/**
 * Live height (px) of the on-screen keyboard, measured from the bottom edge of
 * the screen. `0` whenever no keyboard is up.
 *
 * Read straight off the root provider's shared value rather than through
 * `KeyboardAvoidingView`, and that difference is the whole point for anything
 * inside a `Modal`.
 *
 * `KeyboardAvoidingView` does not read the provider each frame — it keeps its
 * *own* copy of height and progress, seeded from the provider once on mount and
 * moved after that only by keyboard *movement* events. A `Modal` is its own
 * native window, so an overlay that mounts while the screen behind it still has
 * a keyboard up seeds that copy at "keyboard open", and the modal's window
 * never reports a movement for a keyboard that was never inside it. The copy
 * stays latched open for the life of the overlay, and the box is padded by a
 * keyboard that is not on screen — which, for a bottom-anchored sheet, lifts it
 * a keyboard's height off the bottom edge and strands its actions mid-screen.
 *
 * A derived value has no copy to latch: it is recomputed from the provider's
 * value every frame, so an overlay is padded only while a keyboard is genuinely
 * up, whichever window it happened to mount in.
 *
 * @param enabled Pass the surface's own keyboard-avoidance switch. `false`
 * pins the inset at `0` without unsubscribing, so the value stays live if it
 * is turned back on.
 */
export function useKeyboardInset(enabled = true): DerivedValue<number> {
  const { reanimated } = useKeyboardContext();

  /*
    `reanimated.height` is negative-going — it is published to be dropped
    straight into a `translateY` — so the inset is its magnitude. Floored at
    zero: a compensator may shrink the box the sheet sits in, and must never be
    able to push its bottom edge below the screen.
  */
  return useDerivedValue(
    () => (enabled ? Math.max(0, -reanimated.height.value) : 0),
    [enabled],
  );
}
