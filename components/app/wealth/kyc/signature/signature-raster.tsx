import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { EXPORT_HEIGHT, EXPORT_WIDTH } from './constants';

export interface SignatureRasterHandle {
  capture: () => Promise<string>;
}

interface SignatureRasterProps {
  viewBoxWidth: number;
  viewBoxHeight: number;
  children: ReactNode;
}

const CAPTURE_FAILED = 'SIGNATURE_RASTER_EMPTY';
const CAPTURE_TIMEOUT_MS = 15_000;

export const SignatureRaster = forwardRef<
  SignatureRasterHandle,
  SignatureRasterProps
>(function SignatureRaster({ viewBoxWidth, viewBoxHeight, children }, ref) {
  const svgRef = useRef<Svg>(null);
  const cancelCapture = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelCapture.current?.(), []);

  useImperativeHandle(ref, () => ({
    capture: () =>
      new Promise<string>((resolve, reject) => {
        cancelCapture.current?.();
        const svg = svgRef.current;
        if (!svg?.toDataURL) {
          reject(new Error(CAPTURE_FAILED));
          return;
        }
        function clearCapture() {
          clearTimeout(timeout);
          if (cancelCapture.current === cancel) cancelCapture.current = null;
        }
        function cancel() {
          clearCapture();
          reject(new Error(CAPTURE_FAILED));
        }
        const timeout = setTimeout(cancel, CAPTURE_TIMEOUT_MS);
        cancelCapture.current = cancel;
        try {
          svg.toDataURL(
            (base64) => {
              clearCapture();
              if (base64) resolve(base64);
              else reject(new Error(CAPTURE_FAILED));
            },
            { width: EXPORT_WIDTH, height: EXPORT_HEIGHT },
          );
        } catch (cause) {
          clearCapture();
          reject(cause instanceof Error ? cause : new Error(CAPTURE_FAILED));
        }
      }),
  }));

  return (
    <View
      pointerEvents="none"
      style={{ width: 0, height: 0, opacity: 0, overflow: 'hidden' }}
    >
      <Svg
        ref={svgRef}
        height={EXPORT_HEIGHT}
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        width={EXPORT_WIDTH}
      >
        <Rect
          fill="#FFFFFF"
          height={viewBoxHeight}
          width={viewBoxWidth}
          x="0"
          y="0"
        />
        {children}
      </Svg>
    </View>
  );
});
