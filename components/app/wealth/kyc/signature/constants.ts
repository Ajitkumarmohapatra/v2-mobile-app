import { useFonts } from 'expo-font';

export const SIGNATURE_INK = '#1A2F6B';

export const EXPORT_WIDTH = 1200;
export const EXPORT_HEIGHT = 480;

export type SignatureMode = 'style' | 'draw' | 'upload';

export interface CapturedImage {
  uri: string;
  width: number;
  height: number;
}

export const SIGNATURE_MODES: { value: SignatureMode; label: string }[] = [
  { value: 'style', label: 'Style' },
  { value: 'draw', label: 'Draw' },
  { value: 'upload', label: 'Upload' },
];

export interface SignatureStyleFace {
  id: string;
  family: string;

  scale: number;
}

export const SIGNATURE_FACES: SignatureStyleFace[] = [
  { id: 'formal', family: 'GreatVibes-Regular', scale: 1 },
  { id: 'elegant', family: 'Allura-Regular', scale: 1.05 },
  { id: 'casual', family: 'Sacramento-Regular', scale: 1.1 },
  { id: 'brush', family: 'Satisfy-Regular', scale: 0.95 },
  { id: 'bold', family: 'Yellowtail-Regular', scale: 0.92 },
  { id: 'pen', family: 'HomemadeApple-Regular', scale: 0.72 },
];

const SIGNATURE_FONTS = {
  'GreatVibes-Regular': require('@/assets/fonts/signature/GreatVibes-Regular.ttf'),
  'Allura-Regular': require('@/assets/fonts/signature/Allura-Regular.ttf'),
  'Sacramento-Regular': require('@/assets/fonts/signature/Sacramento-Regular.ttf'),
  'Satisfy-Regular': require('@/assets/fonts/signature/Satisfy-Regular.ttf'),
  'Yellowtail-Regular': require('@/assets/fonts/signature/Yellowtail-Regular.ttf'),
  'HomemadeApple-Regular': require('@/assets/fonts/signature/HomemadeApple-Regular.ttf'),
} as const;

export function useSignatureFonts() {
  return useFonts(SIGNATURE_FONTS);
}

export const STYLE_MIN_EXPORT_BYTES = 5 * 1024;

export const DRAW_MIN_INK_LENGTH = 120;

export function measureInkLength(strokes: readonly string[]): number {
  let total = 0;
  for (const stroke of strokes) {
    const points = stroke.match(/-?\d+(?:\.\d+)?/g);
    if (!points) continue;
    for (let i = 2; i + 1 < points.length; i += 2) {
      total += Math.hypot(
        Number(points[i]) - Number(points[i - 2]),
        Number(points[i + 1]) - Number(points[i - 1]),
      );
    }
  }
  return total;
}
