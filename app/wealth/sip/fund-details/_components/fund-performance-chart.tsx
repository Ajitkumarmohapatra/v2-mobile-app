import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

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
      <Svg
        height={CHART_HEIGHT}
        viewBox={`0 0 ${CHART_VIEW_WIDTH} ${CHART_HEIGHT}`}
        width={width}
      >
        <Defs>
          <LinearGradient
            gradientUnits="userSpaceOnUse"
            id="fundPerformanceGradient"
            x1={179}
            x2={179}
            y1={0}
            y2={112}
          >
            <Stop stopColor="#00FFAE" />
            <Stop offset={0.45} stopColor="#005C99" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path
          clipRule="evenodd"
          d="M0 41.6L32.5183 5.2L65.0367 31.2L97.555 26L130.073 20.8L162.592 26L195.408 0L227.927 26L260.445 41.6H292.963L325.482 31.2L358 36.4V52H325.482H292.963H260.445H227.927H195.408H162.592H130.073H97.555H65.0367H32.5183H0V41.6Z"
          fill="url(#fundPerformanceGradient)"
          fillRule="evenodd"
        />
      </Svg>
    </View>
  );
}
