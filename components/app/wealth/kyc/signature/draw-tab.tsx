import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SIGNATURE_INK } from './constants';
import {
  SignatureRaster,
  type SignatureRasterHandle,
} from './signature-raster';
import { SignatureSheet } from './signature-sheet';

const STROKE_WIDTH = 3;

interface DrawTabProps {
  strokes: string[];
  onStrokesChange: (strokes: string[]) => void;
}

export const DrawTab = forwardRef<SignatureRasterHandle, DrawTabProps>(
  function DrawTab({ strokes, onStrokesChange }, ref) {
    const rasterRef = useRef<SignatureRasterHandle>(null);
    const [sheetSize, setSheetSize] = useState({ width: 0, height: 0 });
    const [activeStroke, setActiveStroke] = useState('');
    const activeStrokeRef = useRef('');
    const strokesRef = useRef(strokes);
    strokesRef.current = strokes;

    useImperativeHandle(ref, () => ({
      capture: () =>
        rasterRef.current?.capture() ?? Promise.reject(new Error('NO_RASTER')),
    }));

    const drawingResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponder: () => true,
          onPanResponderGrant: (event) => {
            const { locationX, locationY } = event.nativeEvent;
            activeStrokeRef.current = `M ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
            setActiveStroke(activeStrokeRef.current);
          },
          onPanResponderMove: (event) => {
            const { locationX, locationY } = event.nativeEvent;
            if (!activeStrokeRef.current) return;
            activeStrokeRef.current += ` L ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
            setActiveStroke(activeStrokeRef.current);
          },
          onPanResponderTerminate: () => {
            activeStrokeRef.current = '';
            setActiveStroke('');
          },
          onPanResponderRelease: () => {
            if (activeStrokeRef.current) {
              onStrokesChange([...strokesRef.current, activeStrokeRef.current]);
            }
            activeStrokeRef.current = '';
            setActiveStroke('');
          },
        }),
      [onStrokesChange],
    );

    const isEmpty = strokes.length === 0 && !activeStroke;

    return (
      <View className="flex-1 gap-3">
        <SignatureSheet
          fill
          action={
            <Pressable
              accessibilityRole="button"
              className="rounded-full border border-border-input bg-neutrals-white px-4 py-2"
              onPress={() => {
                activeStrokeRef.current = '';
                setActiveStroke('');
                onStrokesChange([]);
              }}
            >
              <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
                Clear
              </Text>
            </Pressable>
          }
          onLayout={(width, height) => setSheetSize({ width, height })}
        >
          <View
            style={{ position: 'absolute', inset: 0 }}
            {...drawingResponder.panHandlers}
          >
            <Svg height="100%" width="100%">
              {[...strokes, activeStroke]
                .filter(Boolean)
                .map((strokePath, index) => (
                  <Path
                    key={`${index}-${strokePath.length}`}
                    d={strokePath}
                    fill="none"
                    stroke={SIGNATURE_INK}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={STROKE_WIDTH}
                  />
                ))}
            </Svg>
          </View>

          {isEmpty ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                height: '56%',
                alignItems: 'center',
                justifyContent: 'flex-end',
              }}
            >
              <Text className="font-mulish text-mobile-secondary-text text-text-placeholder">
                Sign here
              </Text>
            </View>
          ) : null}
        </SignatureSheet>

        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Use your finger, or your mouse on desktop.
        </Text>

        {sheetSize.width > 0 ? (
          <SignatureRaster
            ref={rasterRef}
            viewBoxHeight={sheetSize.height}
            viewBoxWidth={sheetSize.width}
          >
            {strokes.map((strokePath, index) => (
              <Path
                key={index}
                d={strokePath}
                fill="none"
                stroke={SIGNATURE_INK}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={STROKE_WIDTH}
              />
            ))}
          </SignatureRaster>
        ) : null}
      </View>
    );
  },
);
