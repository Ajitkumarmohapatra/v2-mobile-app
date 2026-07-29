import { fontFamilies } from '@/lib/theme';
import { Image, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import PlayButtonCircle from '@/assets/images/wealth/play-button-circle.svg';
import PlayButtonTriangle from '@/assets/images/wealth/play-button-triangle.svg';

const QUESTION_MARK = require('@/assets/images/wealth/investment-question-mark.webp');

const BANNER_HEIGHT = 122;

function ComplianceTag({ label }: { label: string }) {
  return (
    <View className="rounded-pill bg-brand-secondary px-1 py-0.5">
      <Text className="font-helvetica-heavy text-[8px] leading-[12px] text-neutrals-white">
        {label}
      </Text>
    </View>
  );
}

function BannerBackground() {
  return (
    <Svg
      height="100%"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      width="100%"
    >
      <Defs>
        <RadialGradient
          cx="77.5%"
          cy="62.7%"
          gradientUnits="objectBoundingBox"
          id="investmentLiveGradient"
          rx="55%"
          ry="90%"
        >
          <Stop offset="0" stopColor="#112B00" />
          <Stop offset="0.33" stopColor="#14210C" />
          <Stop offset="0.66" stopColor="#171717" />
        </RadialGradient>
      </Defs>
      <Rect fill="url(#investmentLiveGradient)" height="100%" width="100%" />
    </Svg>
  );
}

/** “Your investment is Live / NOW WHAT?” banner (`5723:20426`). */
export function InvestmentLiveBanner() {
  return (
    <View className="w-full items-center gap-space-8">
      <View
        className="w-full overflow-hidden rounded-small-card"
        style={{ height: BANNER_HEIGHT }}
      >
        <BannerBackground />

        <View className="absolute left-[15.9px] top-1/2 w-[156px] -translate-y-1/2 gap-space-12">
          <View className="gap-space-8">
            <Text
              className="text-brand-accent"
              style={{
                fontFamily: fontFamilies.helvetica.bold,
                fontSize: 21,
                fontStyle: 'italic',
                lineHeight: 21,
              }}
            >
              Your investment Is Live
            </Text>

            <View className="w-full rounded-[8px] bg-brand-secondary px-space-8 py-0.5">
              <Text
                className="font-helvetica-bold text-[20px] text-neutrals-white"
                style={{ lineHeight: 26 }}
              >
                NOW WHAT?
              </Text>
            </View>
          </View>

          <View className="flex-row gap-1">
            <ComplianceTag label="AMFI registered" />
            <ComplianceTag label="ISO certified" />
          </View>
        </View>

        <View
          className="absolute items-center justify-center"
          style={{
            left: '50%',
            top: '50%',
            width: 43,
            height: 43,
            transform: [{ translateX: -21.5 }, { translateY: -21.5 }],
          }}
        >
          <PlayButtonCircle height={43} width={43} />
          <View
            className="absolute items-center justify-center"
            style={{ transform: [{ rotate: '180deg' }, { scaleX: -1 }] }}
          >
            <PlayButtonTriangle height={14} width={14} />
          </View>
        </View>

        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel="Question mark illustration"
          resizeMode="cover"
          source={QUESTION_MARK}
          style={{
            position: 'absolute',
            left: '76.7%',
            top: '54%',
            width: 100,
            height: 100,
            transform: [{ translateX: -50 }, { translateY: -50 }],
          }}
        />
      </View>

      <View className="flex-row items-center justify-center gap-space-8">
        <View className="h-2 w-6 overflow-hidden rounded-[200px]">
          <View className="h-full w-full bg-brand-accent" />
        </View>
        <View className="h-2 w-2 rounded-[200px] bg-brand-secondary" />
        <View className="h-2 w-2 rounded-[200px] bg-brand-secondary" />
      </View>
    </View>
  );
}
