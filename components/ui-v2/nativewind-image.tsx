import { Image as ExpoImage } from 'expo-image';
import { cssInterop } from 'nativewind';

/**
 * `expo-image` with NativeWind's `className` wired to its `style` prop.
 *
 * Third-party components do not understand `className` on their own — the prop
 * is simply dropped, and a class that was carrying the image's width and height
 * takes them with it, collapsing the image to nothing. Registering the interop
 * once here is what makes a Tailwind-sized image possible at all.
 */
cssInterop(ExpoImage, { className: 'style' });

/** Re-exported rather than wrapped so refs and prop types pass through intact. */
export const Image = ExpoImage;
