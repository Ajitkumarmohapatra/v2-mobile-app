import { fontFamilies } from '@/lib/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';

import { FundPartnerLogos } from '@/components/app/wealth/sip/fund-partner-logos';

import { HomeCarousel } from '@/components/app/home/home-carousel';

const BANNER_GRADIENT = ['#060F00', '#0C1D01', '#000000'] as const;

type PromoSlide =
  | {
      id: string;
      kind: 'returns';
      title: string;
      titleAccent: string;
      titleSuffix: string;
      highlight: string;
      footnote: string;
    }
  | {
      id: string;
      kind: 'borrow';
      title: string;
      titleAccent: string;
      highlight: string;
      footnote: string;
    }
  | {
      id: string;
      kind: 'funds';
      title: string;
      titleAccent: string;
      footnote: string;
    };

const SLIDES: PromoSlide[] = [
  {
    id: 'returns',
    kind: 'returns',
    title: 'Invest in ',
    titleAccent: 'Stocks + FD + Gold ',
    titleSuffix: 'with one-click SIP',
    highlight: '15',
    footnote:
      '*Investment returns mentioned are as per last 5 year historical returns. Past performance is not indicative of future performance.',
  },
  {
    id: 'borrow',
    kind: 'borrow',
    title: 'Access instant cash ',
    titleAccent: 'without selling SIP',
    highlight: '9.99',
    footnote:
      '*Borrowing rates are linked to RBI REPO rate. Please check the latest offer on app.',
  },
  {
    id: 'funds',
    kind: 'funds',
    title: 'Your money invested with ',
    titleAccent: "India's top funds",
    footnote: '*T&C apply',
  },
];

function ReturnsSlide({
  slide,
}: {
  slide: Extract<PromoSlide, { kind: 'returns' }>;
}) {
  return (
    <>
      <Text
        style={{
          fontFamily: fontFamilies.helvetica.medium,
          fontSize: 16,
          lineHeight: 16,
          color: '#FFFFFF',
          maxWidth: 194,
        }}
      >
        {slide.title}
        <Text
          style={{
            fontFamily: fontFamilies.helvetica.medium,
            fontStyle: 'italic',
            color: '#9FE470',
          }}
        >
          {slide.titleAccent}
        </Text>
        {slide.titleSuffix}
      </Text>
      <View className="items-end">
        <View className="flex-row items-end">
          <Text
            className="text-brand-accent"
            style={{
              fontFamily: fontFamilies.helvetica.medium,
              fontSize: 33,
              lineHeight: 33,
            }}
          >
            ~
          </Text>
          <Text
            className="text-brand-accent"
            style={{
              fontFamily: fontFamilies.helvetica.bold,
              fontSize: 60,
              lineHeight: 60,
            }}
          >
            {slide.highlight}
          </Text>
          <View className="ml-1 pb-1">
            <Text
              className="text-brand-accent"
              style={{ fontSize: 12, lineHeight: 12 }}
            >
              % p.a.*
            </Text>
            <Text
              className="text-brand-accent"
              style={{ fontSize: 12, lineHeight: 12 }}
            >
              Returns
            </Text>
          </View>
        </View>
      </View>
    </>
  );
}

function BorrowSlide({
  slide,
}: {
  slide: Extract<PromoSlide, { kind: 'borrow' }>;
}) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <View className="max-w-[151px] gap-space-8">
        <Text
          style={{
            fontFamily: fontFamilies.helvetica.medium,
            fontSize: 16,
            lineHeight: 16,
            color: '#FFFFFF',
          }}
        >
          {slide.title}
          <Text
            style={{
              fontFamily: fontFamilies.helvetica.medium,
              fontStyle: 'italic',
              color: '#296700',
            }}
          >
            {slide.titleAccent}
          </Text>
        </Text>
        <View className="self-start rounded-pill bg-brand-accent/10 px-1 py-0.5">
          <Text className="font-helvetica-bold text-[6px] leading-[100%] text-brand-accent">
            SIP STILL EARNS ~15% p.a.*
          </Text>
        </View>
      </View>
      <View className="items-end">
        <View className="flex-row items-end">
          <Text
            className="text-brand-accent"
            style={{ fontSize: 13.6, lineHeight: 13.6 }}
          >
            @
          </Text>
          <Text
            className="text-brand-accent"
            style={{
              fontFamily: fontFamilies.helvetica.bold,
              fontSize: 42,
              lineHeight: 42,
            }}
          >
            {slide.highlight}
          </Text>
          <View className="ml-1 pb-1">
            <Text
              className="text-brand-accent"
              style={{ fontSize: 12, lineHeight: 12 }}
            >
              % p.a.*
            </Text>
            <Text
              className="text-brand-accent"
              style={{ fontSize: 12, lineHeight: 12 }}
            >
              Interest
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function FundsSlide({
  slide,
}: {
  slide: Extract<PromoSlide, { kind: 'funds' }>;
}) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <FundPartnerLogos size={35} />
      <Text
        style={{
          fontFamily: fontFamilies.helvetica.medium,
          fontSize: 18,
          lineHeight: 18,
          color: '#FFFFFF',
          maxWidth: 198,
        }}
      >
        {slide.title}
        <Text
          style={{
            fontFamily: fontFamilies.helvetica.medium,
            fontStyle: 'italic',
            color: '#9FE870',
          }}
        >
          {slide.titleAccent}
        </Text>
      </Text>
    </View>
  );
}

function PromoBanner({ slide }: { slide: PromoSlide }) {
  return (
    <View className="h-[83.5px] w-full overflow-hidden rounded-small-card">
      <LinearGradient
        colors={[...BANNER_GRADIENT]}
        end={{ x: 1, y: 1 }}
        locations={[0.06, 0.71, 0.96]}
        start={{ x: 0, y: 0 }}
        style={{
          flex: 1,
          paddingHorizontal: 16,
          paddingVertical: 12,
          justifyContent: 'center',
        }}
      >
        {slide.kind === 'returns' ? <ReturnsSlide slide={slide} /> : null}
        {slide.kind === 'borrow' ? <BorrowSlide slide={slide} /> : null}
        {slide.kind === 'funds' ? <FundsSlide slide={slide} /> : null}
        <Text
          className="absolute bottom-1 left-4 right-4"
          numberOfLines={1}
          style={{ fontSize: 4, lineHeight: 4, color: '#808080' }}
        >
          {slide.footnote}
        </Text>
      </LinearGradient>
    </View>
  );
}

/** Dark promo banner carousel (`5723:20633`). */
export function HomePromoCarousel() {
  return (
    <HomeCarousel
      slides={SLIDES.map((slide) => ({
        id: slide.id,
        content: <PromoBanner slide={slide} />,
      }))}
    />
  );
}
