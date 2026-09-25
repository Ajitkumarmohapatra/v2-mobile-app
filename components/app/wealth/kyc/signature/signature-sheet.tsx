import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';

interface SignatureSheetProps {
  children?: ReactNode;

  action?: ReactNode;

  fill?: boolean;

  aspectRatio?: number;
  onLayout?: (width: number, height: number) => void;
}

const MIN_FILL_HEIGHT = 260;

export const BASELINE_RATIO = 0.62;

function DotGrid() {
  return (
    <Svg height="100%" width="100%">
      <Defs>
        <Pattern
          height="14"
          id="sheet-dots"
          patternUnits="userSpaceOnUse"
          width="14"
        >
          <Circle cx="1.2" cy="1.2" fill="#0E100D" opacity={0.06} r="1.2" />
        </Pattern>
      </Defs>
      <Rect fill="url(#sheet-dots)" height="100%" width="100%" />
    </Svg>
  );
}

function Baseline() {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: `${BASELINE_RATIO * 100}%`,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        gap: 8,
      }}
    >
      <Text className="font-mulish text-mobile-body-text text-text-tertiary">
        ✕
      </Text>
      <View style={{ flex: 1, height: 1 }}>
        <Svg height="1" width="100%">
          <Line
            stroke="#8A8D88"
            strokeDasharray="3 4"
            strokeWidth="1"
            x1="0"
            x2="100%"
            y1="0.5"
            y2="0.5"
          />
        </Svg>
      </View>
    </View>
  );
}

export function SignatureSheet({
  children,
  action,
  fill = false,
  aspectRatio = 16 / 11,
  onLayout,
}: SignatureSheetProps) {
  return (
    <View
      className="w-full overflow-hidden rounded-2xl bg-bg-surface-alt"
      style={fill ? { flex: 1, minHeight: MIN_FILL_HEIGHT } : { aspectRatio }}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        onLayout?.(width, height);
      }}
    >
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
        <DotGrid />
      </View>

      <Baseline />

      {children}

      {action ? (
        <View style={{ position: 'absolute', right: 12, top: 12 }}>
          {action}
        </View>
      ) : null}
    </View>
  );
}
