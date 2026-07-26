import Svg, { Circle, G } from 'react-native-svg';

const SIZE = 107;
const STROKE = 20;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

const DEBT_COLOR = '#f97171';
const EQUITY_COLOR = '#b277ff';

export interface FundAllocationDonutProps {
  /** Percentage points, 0–100. Validated by the caller. */
  debtPercent: number;
  equityPercent: number;
}

const clampPercent = (value: number): number =>
  Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0;

/** Donut chart from Figma `4960:22436`. */
export function FundAllocationDonut({
  debtPercent,
  equityPercent,
}: FundAllocationDonutProps) {
  const debtLength = CIRCUMFERENCE * (clampPercent(debtPercent) / 100);
  const equityLength = CIRCUMFERENCE * (clampPercent(equityPercent) / 100);

  return (
    <Svg height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE}>
      <G transform={`rotate(-90 ${CENTER} ${CENTER})`}>
        <Circle
          cx={CENTER}
          cy={CENTER}
          fill="none"
          r={RADIUS}
          stroke={DEBT_COLOR}
          strokeDasharray={`${debtLength} ${CIRCUMFERENCE - debtLength}`}
          strokeWidth={STROKE}
        />
        <Circle
          cx={CENTER}
          cy={CENTER}
          fill="none"
          r={RADIUS}
          stroke={EQUITY_COLOR}
          strokeDasharray={`${equityLength} ${CIRCUMFERENCE - equityLength}`}
          strokeDashoffset={-debtLength}
          strokeWidth={STROKE}
        />
      </G>
    </Svg>
  );
}

export const ALLOCATION_COLORS = {
  debt: DEBT_COLOR,
  equity: EQUITY_COLOR,
} as const;
