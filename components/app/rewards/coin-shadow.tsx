import { useThemeColors } from '@/lib/theme';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

const GRADIENT_ID = 'coin-contact-shadow';

export function CoinShadow() {
  const colors = useThemeColors();
  const shadowColor = colors.text.primary;

  return (
    <Svg height={16} viewBox="0 0 100 20" width={240}>
      <Defs>
        <RadialGradient cx="50%" cy="50%" id={GRADIENT_ID} rx="50%" ry="50%">
          <Stop offset="0%" stopColor={shadowColor} stopOpacity={0.5} />
          <Stop offset="55%" stopColor={shadowColor} stopOpacity={0.25} />
          <Stop offset="100%" stopColor={shadowColor} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="50" cy="10" fill={`url(#${GRADIENT_ID})`} rx="144" ry="10" />
    </Svg>
  );
}
