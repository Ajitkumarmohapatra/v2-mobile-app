import Svg, { Circle, G } from 'react-native-svg';

import type { AllocationSlice } from '@/lib/wealth/fund-allocation';

const SIZE = 107;
const STROKE = 20;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

export interface FundAllocationDonutProps {
  /**
   * Slices in draw order. Any number of them: a multi-asset fund reports
   * equity, FD *and* gold, and a fixed two-arc chart silently dropped the
   * third.
   */
  slices: AllocationSlice[];
}

const clampPercent = (value: number): number =>
  Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0;

/** Donut chart from Figma `4960:22436`. */
export function FundAllocationDonut({ slices }: FundAllocationDonutProps) {
  let offset = 0;

  return (
    <Svg height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE}>
      <G transform={`rotate(-90 ${CENTER} ${CENTER})`}>
        {slices.map((slice) => {
          const length = CIRCUMFERENCE * (clampPercent(slice.percent) / 100);
          const dashOffset = -offset;
          offset += length;
          return (
            <Circle
              key={slice.key}
              cx={CENTER}
              cy={CENTER}
              fill="none"
              r={RADIUS}
              stroke={slice.color}
              strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
              strokeDashoffset={dashOffset}
              strokeWidth={STROKE}
            />
          );
        })}
      </G>
    </Svg>
  );
}
