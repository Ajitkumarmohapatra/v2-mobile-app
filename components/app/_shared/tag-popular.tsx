import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useId, useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Figma `Tags - Popular` bottom fill — 111.61deg green ramp. */
const PILL_GRADIENT = [
  { offset: '0.00326', color: '#9FE870' },
  { offset: '0.5026', color: '#8FD165' },
  { offset: '0.9967', color: '#7CB557' },
] as const;

const RIBBON_WIDTH = 77;
const BASKET_RIBBON_WIDTH = 68;
const RIBBON_HEIGHT = 5;

function pillGradientEndpoints(width: number, height: number) {
  const angleDeg = 111.61020635775357;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const cx = width / 2;
  const cy = height / 2;
  const len = Math.sqrt(width * width + height * height) / 2;

  return {
    x1: cx - dx * len,
    y1: cy - dy * len,
    x2: cx + dx * len,
    y2: cy + dy * len,
  };
}

export interface TagPopularProps {
  children?: string;
  /** `ribbon` — intent cards. `basket` — SIP fund basket. `compact` — amount preset chip. */
  variant?: 'ribbon' | 'basket' | 'compact';
  className?: string;
}

/** BM Design `Tags - Popular` — ribbon badge (“Best for you”). */
export function TagPopular({
  children = 'Best for you',
  variant = 'ribbon',
  className,
}: TagPopularProps) {
  const colors = useThemeColors();
  const topGradId = useId().replace(/:/g, '');
  const compactGradId = useId().replace(/:/g, '');
  const pillGradId = useId().replace(/:/g, '');
  const [pillSize, setPillSize] = useState({ width: 49, height: 15 });

  const onPillLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== pillSize.width || height !== pillSize.height) {
      setPillSize({ width, height });
    }
  };

  const pillGradient =
    pillSize.width > 0
      ? pillGradientEndpoints(pillSize.width, pillSize.height)
      : null;

  if (variant === 'compact') {
    return (
      <View className={cn('items-center', className)}>
        <Svg
          height={5}
          style={{ marginBottom: -5 }}
          viewBox="0 0 62 5"
          width={62}
        >
          <Defs>
            <LinearGradient
              gradientUnits="userSpaceOnUse"
              id={compactGradId}
              x1={-1.32}
              x2={63.32}
              y1={2.5}
              y2={2.5}
            >
              <Stop offset="0" stopColor={colors.brand.secondary} />
              <Stop offset="1" stopColor={colors.text.onAccent} />
            </LinearGradient>
          </Defs>
          <Path d="M3 0H59L62 5H0L3 0Z" fill={`url(#${compactGradId})`} />
        </Svg>
        <View
          className="w-14 items-center overflow-hidden rounded-bl-[8px] rounded-br-[8px] bg-brand-secondary px-1 shadow-sm"
          style={{
            shadowColor: '#000000',
            shadowOffset: { width: 2, height: 2 },
            shadowOpacity: 0.2,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-bg-card',
            })}
            style={{ fontWeight: '700', fontSize: 7, lineHeight: 11 }}
          >
            {children}
          </Text>
        </View>
      </View>
    );
  }

  if (variant === 'basket') {
    return (
      <View className={cn('items-center', className)}>
        <Svg
          height={RIBBON_HEIGHT}
          style={{ marginBottom: -RIBBON_HEIGHT }}
          viewBox={`0 0 ${BASKET_RIBBON_WIDTH} 5`}
          width={BASKET_RIBBON_WIDTH}
        >
          <Defs>
            <LinearGradient
              gradientUnits="userSpaceOnUse"
              id={topGradId}
              x1={-1.45}
              x2={69.45}
              y1={2.5}
              y2={2.5}
            >
              <Stop offset="0" stopColor={colors.brand.secondary} />
              <Stop offset="1" stopColor={colors.text.onAccent} />
            </LinearGradient>
          </Defs>
          <Path
            d={`M3 0H${BASKET_RIBBON_WIDTH - 3}L${BASKET_RIBBON_WIDTH} 5H0L3 0Z`}
            fill={`url(#${topGradId})`}
          />
        </Svg>
        <View
          className="items-center overflow-hidden rounded-bl-[8px] rounded-br-[8px] bg-brand-secondary px-1"
          style={{
            shadowColor: '#000000',
            shadowOffset: { width: 2, height: 2 },
            shadowOpacity: 0.2,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-neutrals-white',
            })}
          >
            {children}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className={cn('h-[15px] items-center', className)}>
      <View className="flex-col items-center">
        <Svg
          height={RIBBON_HEIGHT}
          style={{ marginBottom: -RIBBON_HEIGHT }}
          viewBox="0 0 77 5"
          width={RIBBON_WIDTH}
        >
          <Defs>
            <LinearGradient
              gradientUnits="userSpaceOnUse"
              id={topGradId}
              x1={-1.6383}
              x2={78.6383}
              y1={2.5}
              y2={2.5}
            >
              <Stop offset="0" stopColor={colors.brand.secondary} />
              <Stop offset="1" stopColor={colors.text.onAccent} />
            </LinearGradient>
          </Defs>
          <Path d="M3 0H74L77 5H0L3 0Z" fill={`url(#${topGradId})`} />
        </Svg>

        <View
          className="relative overflow-hidden rounded-bl-[8px] rounded-br-[8px] px-1"
          style={{
            shadowColor: '#000000',
            shadowOffset: { width: 2, height: 2 },
            shadowOpacity: 0.2,
            shadowRadius: 2,
            elevation: 2,
          }}
          onLayout={onPillLayout}
        >
          {pillGradient ? (
            <Svg
              height={pillSize.height}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
              }}
              width={pillSize.width}
            >
              <Defs>
                <LinearGradient
                  gradientUnits="userSpaceOnUse"
                  id={pillGradId}
                  x1={pillGradient.x1}
                  x2={pillGradient.x2}
                  y1={pillGradient.y1}
                  y2={pillGradient.y2}
                >
                  {PILL_GRADIENT.map((stop) => (
                    <Stop
                      key={stop.offset}
                      offset={stop.offset}
                      stopColor={stop.color}
                    />
                  ))}
                </LinearGradient>
              </Defs>
              <Rect
                fill={`url(#${pillGradId})`}
                height={pillSize.height}
                width={pillSize.width}
              />
            </Svg>
          ) : null}

          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-on-accent',
            })}
            style={{ fontWeight: '700', fontSize: 10, lineHeight: 15 }}
          >
            {children}
          </Text>
        </View>
      </View>
    </View>
  );
}
