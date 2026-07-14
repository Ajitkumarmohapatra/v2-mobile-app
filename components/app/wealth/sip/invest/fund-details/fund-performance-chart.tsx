import { useState } from 'react';
import { View } from 'react-native';

import ChartArea from '@/assets/images/wealth/fund-performance-chart.svg';

const CHART_HEIGHT = 52;
const CHART_VIEW_WIDTH = 358;

export interface FundPerformanceChartProps {
  className?: string;
}

/** Area chart from Figma `4960:22274` performance block. */
export function FundPerformanceChart({ className }: FundPerformanceChartProps) {
  const [width, setWidth] = useState(CHART_VIEW_WIDTH);

  return (
    <View
      className={className}
      style={{ height: CHART_HEIGHT }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <ChartArea height={CHART_HEIGHT} width={width} />
    </View>
  );
}
