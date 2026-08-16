import RiskMeterArc from '@/assets/images/risk-meter.svg';
import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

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

/**
 * Arc colours, low risk → high risk, read off `risk-meter.svg`. The fractions
 * are where each coloured segment starts and ends along the arc, so the knob
 * always picks up the colour of the band it is sitting on.
 */
const SEGMENTS = [
  { from: 0, to: 0.47, color: '#75C57F' },
  { from: 0.5, to: 0.69, color: '#F6CF7D' },
  { from: 0.7, to: 0.86, color: '#EA973D' },
  { from: 0.87, to: 1, color: '#D76B66' },
];

/** Geometry of `risk-meter.svg`, in its own viewBox units. */
const ARC_WIDTH = 280;
const ARC_HEIGHT = 151;
const CENTRE_X = 141.5;
const CENTRE_Y = 143;
/** Centreline of the coloured band (outer 141.5, inner 125.2). */
const RADIUS = 133.35;

/** Geometry of the knob — its canvas is mostly the blurred glow. */
const NOB_VIEW_WIDTH = 175;
const NOB_VIEW_HEIGHT = 170;
const NOB_CENTRE_X = 87.28;
const NOB_CENTRE_Y = 84.67;

/**
 * `risk-meter-nob.svg`, inlined so the colour is a real prop.
 *
 * The export hard-codes the orange it was designed against, and `currentColor`
 * through the SVG transformer does not survive reliably — the knob has to
 * repaint per band, so it is drawn here instead of imported.
 */
function RiskMeterNob({
  color,
  height,
  width,
}: {
  color: string;
  height: number;
  width: number;
}) {
  return (
    <Svg
      height={height}
      viewBox={`0 0 ${NOB_VIEW_WIDTH} ${NOB_VIEW_HEIGHT}`}
      width={width}
    >
      <Circle
        cx="86"
        cy="84"
        r="11"
        fill="#F9F9F9"
        stroke={color}
        strokeWidth="8"
      />
    </Svg>
  );
}

/** Point on the gauge arc. `fraction` runs 0 (left/low) → 1 (right/high). */
function pointAt(fraction: number) {
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, fraction)));
  return {
    x: CENTRE_X + RADIUS * Math.cos(angle),
    y: CENTRE_Y - RADIUS * Math.sin(angle),
  };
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
  riskProfile: string;
}

export function RiskMeterCard({ riskProfile }: RiskMeterCardProps) {
  const [arcWidth, setArcWidth] = useState(0);
  const band = resolveBand(riskProfile);
  if (!band) return null;

  const knob = pointAt(band.position);
  const knobColour = colourAt(band.position);

  // The knob is positioned in real pixels, so it needs the laid-out arc width.
  const scale = arcWidth / ARC_WIDTH;
  const nobWidth = NOB_VIEW_WIDTH * scale;
  const nobHeight = NOB_VIEW_HEIGHT * scale;

  function handleLayout(event: LayoutChangeEvent) {
    setArcWidth(event.nativeEvent.layout.width);
  }

  return (
    <View className="w-full gap-3 rounded-small-card border border-border bg-bg-card p-4">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Risk meter
      </Text>

      <View
        accessibilityLabel={`Risk rating: ${band.label}`}
        onLayout={handleLayout}
        style={{
          alignSelf: 'stretch',
          aspectRatio: ARC_WIDTH / ARC_HEIGHT,
          marginHorizontal: 8,
        }}
      >
        <RiskMeterArc width="100%" height="100%" />

        {arcWidth > 0 ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: (knob.x - NOB_CENTRE_X) * scale,
              top: (knob.y - NOB_CENTRE_Y) * scale,
            }}
          >
            <RiskMeterNob
              color={knobColour}
              height={nobHeight}
              width={nobWidth}
            />
          </View>
        ) : null}

        <View
          className="absolute inset-x-0 items-center"
          style={{ top: CENTRE_Y * scale - 62 }}
          pointerEvents="none"
        >
          <Text
            adjustsFontSizeToFit
            className="font-mulish-black text-mobile-heading-1 leading-[120%] text-text-tertiary"
            minimumFontScale={0.5}
            numberOfLines={1}
          >
            {band.label}
          </Text>
        </View>
      </View>

      <View className="w-full flex-row items-center justify-between px-2">
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          Low Risk
        </Text>
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          High Risk
        </Text>
      </View>

      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        SEBI standardized riskometer
      </Text>
    </View>
  );
}
