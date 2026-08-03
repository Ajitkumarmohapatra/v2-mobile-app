import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';

import { FundPartnerLogos } from '@/components/app/wealth/sip/fund-partner-logos';
import { Numerals } from '@/components/ui-v2/numerals';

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
      <Text className="max-w-[194px] font-mulish-medium text-mobile-heading-3 leading-[150%] text-[#FFFFFF]">
        {slide.title}
        <Text className="font-mulish-medium italic text-[#9FE470]">
          {slide.titleAccent}
        </Text>
        {slide.titleSuffix}
      </Text>
      <View className="items-end">
        <View className="flex-row items-end">
          <Text className="font-mulish-medium text-mobile-heading-1 leading-[120%] text-brand-accent">
            ~
          </Text>
          {/*
            The one figure in the app that stays Helvetica: the illustrative
            `~15% p.a.` returns headline is set as display type, not as a
            number the reader is meant to read off.
          */}
          <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-brand-accent">
            {slide.highlight}
          </Text>
          <View className="ml-1 pb-1">
            <Text className="text-mobile-secondary-text leading-[150%] text-brand-accent">
              % p.a.*
            </Text>
            <Text className="text-mobile-secondary-text leading-[150%] text-brand-accent">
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
        <Text className="font-mulish-medium text-mobile-heading-3 leading-[150%] text-[#FFFFFF]">
          {slide.title}
          <Text className="font-mulish-medium italic text-[#296700]">
            {slide.titleAccent}
          </Text>
        </Text>
        <View className="self-start rounded-pill bg-brand-accent/10 px-1 py-0.5">
          <Text className="font-mulish-bold text-mobile-chip-text leading-[120%] text-brand-accent">
            SIP STILL EARNS ~15% p.a.*
          </Text>
        </View>
      </View>
      <View className="items-end">
        <View className="flex-row items-end">
          <Text className="text-mobile-body-text leading-[150%] text-brand-accent">
            @
          </Text>
          <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-brand-accent">
            {slide.highlight}
          </Text>
          <View className="ml-1 pb-1">
            <Text className="text-mobile-secondary-text leading-[150%] text-brand-accent">
              % p.a.*
            </Text>
            <Text className="text-mobile-secondary-text leading-[150%] text-brand-accent">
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
      <Text className="max-w-[198px] font-mulish-medium text-mobile-heading-3 leading-[150%] text-[#FFFFFF]">
        {slide.title}
        <Text className="font-mulish-medium italic text-[#9FE870]">
          {slide.titleAccent}
        </Text>
      </Text>
    </View>
  );
}

/**
 * One promo banner.
 *
 * Height is whatever the slide's own content needs — never a fixed figure. The
 * banner used to be pinned to 83.5px with `overflow-hidden`, so a slide whose
 * copy ran to two lines (or a device with larger text) had the bottom of its
 * content quietly cut off, footnote included.
 */
function PromoBanner({ slide }: { slide: PromoSlide }) {
  return (
    // `flex-1` fills the height the carousel derives from its tallest slide, so
    // the banner still sizes to content — just to the content of whichever
    // slide needs the most room, rather than jumping as the user swipes.
    <View className="w-full flex-1 overflow-hidden rounded-small-card">
      <LinearGradient
        colors={[...BANNER_GRADIENT]}
        end={{ x: 1, y: 1 }}
        locations={[0.06, 0.71, 0.96]}
        start={{ x: 0, y: 0 }}
        style={{
          flex: 1,
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 8,
          justifyContent: 'center',
        }}
      >
        {slide.kind === 'returns' ? <ReturnsSlide slide={slide} /> : null}
        {slide.kind === 'borrow' ? <BorrowSlide slide={slide} /> : null}
        {slide.kind === 'funds' ? <FundsSlide slide={slide} /> : null}
        {/*
          In flow, not absolutely positioned: the footnote is legally required
          copy, so it has to add to the banner's height rather than float over
          whatever happens to be beneath it.
        */}
        <Text className="font-mulish text-mobile-chip-text leading-[120%] text-[#808080]">
          <Numerals>{slide.footnote}</Numerals>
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
      // Equal-height slides: the carousel takes the height of its tallest
      // banner and the rest match it, so swiping does not resize the row.
      stretch
    />
  );
}
