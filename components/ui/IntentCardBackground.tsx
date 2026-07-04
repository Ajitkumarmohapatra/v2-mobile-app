import { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

type IntentFlow = 'save' | 'borrow';

const SAVE_SHAPE =
  'M12 0.5H346C352.351 0.500003 357.5 5.64873 357.5 12V143.115C357.5 149.467 352.351 154.615 346 154.615H327C320.096 154.615 314.5 160.212 314.5 167.115V186C314.5 192.351 309.351 197.5 303 197.5H12C5.64873 197.5 0.5 192.351 0.5 186V12C0.5 5.64873 5.64873 0.5 12 0.5Z';

const BORROW_SHAPE =
  'M12 0.5H346C352.351 0.500003 357.5 5.64873 357.5 12V152C357.5 158.351 352.351 163.5 346 163.5H326C319.096 163.5 313.5 169.096 313.5 176V196C313.5 202.351 308.351 207.5 302 207.5H12C5.64873 207.5 0.5 202.351 0.5 196V12C0.5 5.64873 5.64873 0.5 12 0.5Z';

const strokeColors: Record<IntentFlow, string> = {
  save: '#26AE95',
  borrow: '#6C4DFF',
};

/** Figma `Subtract` — shaped card background with calculator notch. */
export function IntentCardBackground({ flow }: { flow: IntentFlow }) {
  const gradId = useId().replace(/:/g, '');
  const isSave = flow === 'save';
  const viewBox = isSave ? '0 0 358 198' : '0 0 358 208';
  const shape = isSave ? SAVE_SHAPE : BORROW_SHAPE;

  return (
    <Svg
      height="100%"
      preserveAspectRatio="none"
      viewBox={viewBox}
      width="100%"
    >
      <Path d={shape} fill="#FFFFFF" />
      <Path d={shape} fill={`url(#${gradId})`} fillOpacity={0.2} />
      <Path d={shape} fill="none" stroke={strokeColors[flow]} strokeWidth={1} />
      <Defs>
        {isSave ? (
          <LinearGradient
            gradientUnits="userSpaceOnUse"
            id={gradId}
            x1={179}
            x2={179}
            y1={0}
            y2={198}
          >
            <Stop stopColor="#15B295" />
            <Stop offset={1} stopColor="#00FFD0" />
          </LinearGradient>
        ) : (
          <LinearGradient
            gradientUnits="userSpaceOnUse"
            id={gradId}
            x1={179}
            x2={179}
            y1={0}
            y2={208}
          >
            <Stop stopColor="#6C4DFF" />
            <Stop offset={1} stopColor="#281C5E" />
          </LinearGradient>
        )}
      </Defs>
    </Svg>
  );
}
