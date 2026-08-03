import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

/**
 * SEBI's six riskometer bands, in order.
 *
 * The fact sheet publishes the band as free text (`"Very High"`), never a
 * numeric score, so the needle is placed from the band and the band is what the
 * gauge reads out. A number here would be invented.
 */
const BANDS: { match: RegExp; label: string; position: number }[] = [
  { match: /^low$/i, label: 'Low', position: 0.08 },
  {
    match: /low\s*(to|-)?\s*moderate/i,
    label: 'Low to Moderate',
    position: 0.25,
  },
  { match: /moderately\s*high/i, label: 'Moderately High', position: 0.6 },
  { match: /^moderate$/i, label: 'Moderate', position: 0.42 },
  { match: /very\s*high/i, label: 'Very High', position: 0.94 },
  { match: /^high$/i, label: 'High', position: 0.78 },
];

/** Arc colours, low risk → high risk. */
const SEGMENTS = [
  { from: 0, to: 0.42, color: '#7EC77E' },
  { from: 0.44, to: 0.63, color: '#F2CE6B' },
  { from: 0.65, to: 0.84, color: '#E08B3F' },
  { from: 0.86, to: 1, color: '#D9584E' },
];

const WIDTH = 300;
const HEIGHT = 172;
const CENTRE_X = WIDTH / 2;
const CENTRE_Y = 150;
const RADIUS = 140;
const STROKE = 16;
const TICK_RADIUS = 120;
const TICK_COUNT = 21;

/** Point on the gauge arc. `fraction` runs 0 (left/low) → 1 (right/high). */
function pointAt(fraction: number, radius: number) {
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, fraction)));
  return {
    x: CENTRE_X + radius * Math.cos(angle),
    y: CENTRE_Y - radius * Math.sin(angle),
  };
}

function arcPath(from: number, to: number): string {
  const start = pointAt(from, RADIUS);
  const end = pointAt(to, RADIUS);
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

function resolveBand(riskProfile: string) {
  return BANDS.find((band) => band.match.test(riskProfile.trim()));
}

function colourAt(position: number): string {
  const segment =
    SEGMENTS.find((entry) => position >= entry.from && position <= entry.to) ??
    SEGMENTS[SEGMENTS.length - 1];
  return segment.color;
}

export interface RiskMeterCardProps {
  /** `summary.riskProfile`, verbatim from the fact sheet. */
  riskProfile: string;
}

/**
 * Riskometer gauge for the overview tab.
 *
 * Renders nothing for a band the fact sheet words in a way SEBI does not
 * define — a needle parked at a guessed angle is a risk rating we invented.
 */
export function RiskMeterCard({ riskProfile }: RiskMeterCardProps) {
  const band = resolveBand(riskProfile);
  if (!band) return null;

  const knob = pointAt(band.position, RADIUS);
  const knobColour = colourAt(band.position);

  return (
    <View className="w-full gap-space-12 rounded-small-card border border-border bg-bg-card p-space-16">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Risk meter
      </Text>

      <View className="w-full items-center">
        <Svg
          height={HEIGHT}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          width="100%"
          accessibilityLabel={`Risk rating: ${band.label}`}
        >
          {SEGMENTS.map((segment) => (
            <Path
              key={segment.color}
              d={arcPath(segment.from, segment.to)}
              fill="none"
              stroke={segment.color}
              strokeLinecap="round"
              strokeWidth={STROKE}
            />
          ))}

          {Array.from({ length: TICK_COUNT }).map((_, index) => {
            const tick = pointAt(index / (TICK_COUNT - 1), TICK_RADIUS);
            return (
              <Circle
                key={index}
                cx={tick.x}
                cy={tick.y}
                fill="#C9CCC6"
                r={1.5}
              />
            );
          })}

          <Circle cx={knob.x} cy={knob.y} fill={knobColour} r={STROKE * 0.85} />
          <Circle cx={knob.x} cy={knob.y} fill="#FFFFFF" r={STROKE * 0.34} />
        </Svg>

        {/* Absolutely placed so the readout sits inside the arc, as designed. */}
        <View
          className="absolute inset-x-0 items-center"
          style={{ top: CENTRE_Y - 62 }}
          pointerEvents="none"
        >
          <Text
            adjustsFontSizeToFit
            className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary"
            minimumFontScale={0.5}
            numberOfLines={1}
          >
            {band.label}
          </Text>
        </View>
      </View>

      <View className="-mt-2 w-full flex-row items-center justify-center gap-[240px]">
        <Text className="font-helvetica text-mobile-secondary-text leading-[150%] text-text-secondary">
          Low Risk
        </Text>
        <Text className="font-helvetica text-mobile-secondary-text leading-[150%] text-text-secondary">
          High Risk
        </Text>
      </View>

      <Text className="font-helvetica text-mobile-secondary-text leading-[150%] text-text-secondary">
        SEBI standardized riskometer
      </Text>
    </View>
  );
}
