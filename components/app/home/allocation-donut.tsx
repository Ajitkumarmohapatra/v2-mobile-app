import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { ALLOCATION_ITEMS } from '@/app/home/_shared/home-data';

const SIZE = 100;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const GAP = 4; // px gap between segments

/** Allocation donut ring (`5723:20987`). */
export function AllocationDonut() {
  let offset = 0;

  return (
    <View style={{ width: SIZE, height: SIZE }}>
      <Svg height={SIZE} width={SIZE}>
        <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
          {ALLOCATION_ITEMS.map((item) => {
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
