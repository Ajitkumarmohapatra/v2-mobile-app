import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

const SIZE = 100;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const GAP = 4; // px gap between segments

/** Brand colours per asset class; the API sends only label + percent. */
const ALLOCATION_COLORS: Record<string, string> = {
  Stocks: '#4F8EF7',
  FD: '#9B6BFF',
  Gold: '#E9B824',
  Others: '#4D4D4D',
};
const FALLBACK_COLOR = '#4D4D4D';

export function allocationColor(label: string): string {
  return ALLOCATION_COLORS[label] ?? FALLBACK_COLOR;
}

export interface AllocationDonutItem {
  label: string;
  percent: number;
  color: string;
}

export interface AllocationDonutProps {
  items: AllocationDonutItem[];
}

/** Allocation donut ring (`5723:20987`). Segments come from real allocation. */
export function AllocationDonut({ items }: AllocationDonutProps) {
  let offset = 0;

  return (
    <View style={{ width: SIZE, height: SIZE }}>
      <Svg height={SIZE} width={SIZE}>
        <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
          {items.map((item) => {
            const len = (item.percent / 100) * C;
            const dash = Math.max(len - GAP, 0);
            const circle = (
              <Circle
                key={item.label}
                cx={SIZE / 2}
                cy={SIZE / 2}
                fill="none"
                r={R}
                stroke={item.color}
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-offset}
                strokeWidth={STROKE}
              />
            );
            offset += len;
            return circle;
          })}
        </G>
      </Svg>
    </View>
  );
}
