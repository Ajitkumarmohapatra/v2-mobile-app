import { HeroImage } from '@/components/ui-v2/image';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { Text, View } from 'react-native';

const BG_SOURCE = remoteImageSource(RemoteImage.BorrowBanner);
// Source image is 1432 x 1252. Lock the banner to that ratio so the coin art
// never gets cropped when the hero image's `cover` fit runs on other widths.
const BG_ASPECT_RATIO = 1432 / 1252;

export interface BorrowBannerProps {
  /** Amount the user has invested so far, in INR. */
  invested: number;
  /** Minimum balance required to unlock the credit line, in INR. */
  threshold: number;
}

function formatInr(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

/** Compact ₹ label (e.g. ₹25K) used inside the banner copy. */
function formatInrCompact(value: number): string {
  if (value >= 1000) return `₹${value / 1000}K`;
  return formatInr(value);
}

/**
 * State-aware promotional banner for the Borrow screen.
 *
 * - Not-started (invested <= 0): generic "Borrow without selling a rupee" copy.
 * - In-progress (invested < threshold): "Keep going. Almost there." with the
 *   dynamic remaining amount inlined into the subline.
 *
 * The image is purely background art (coins + gradient); all text/pills are
 * React-rendered so the dynamic ₹ value can update with the portfolio query.
 *
 * Every colour here is a theme-invariant token — the copy sits on a fixed dark
 * photograph, so a token that flips with the colour scheme would go unreadable
 * in one of them.
 */
export function BorrowBanner({ invested, threshold }: BorrowBannerProps) {
  const notStarted = invested <= 0;
  const remaining = Math.max(threshold - invested, 0);

  const headlineLine1 = notStarted ? 'Borrow without' : 'Keep going.';
  const headlineLine2 = notStarted ? 'selling a rupee' : 'Almost there.';
  const subline = notStarted
    ? `Start SIP & unlock credit at ${formatInrCompact(threshold)}`
    : `${formatInr(remaining)} more to unlock credit line.`;

  return (
    <View
      className="w-full overflow-hidden rounded-large-card"
      style={{ aspectRatio: BG_ASPECT_RATIO }}
    >
      <HeroImage
        accessibilityLabel={
          notStarted
            ? 'Borrow without selling a rupee'
            : 'Almost there — keep investing to unlock your credit line'
        }
        priority="high"
        source={BG_SOURCE}
      />

      <View className="flex-1 justify-between p-4">
        {/* Top: pill + headline + subline */}
        <View className="gap-3">
          <View className="self-start rounded-pill bg-brand-secondary px-3 py-1">
            <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-brand-accent">
              No credit score required
            </Text>
          </View>

          <View>
            <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-neutrals-white">
              {headlineLine1}
            </Text>
            <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-brand-accent">
              {headlineLine2}
            </Text>
          </View>

          <Text className="font-mulish text-mobile-body-text leading-[150%] text-neutrals-white/80">
            {subline}
          </Text>
        </View>

        {/* Middle: two stat cards */}
        <View className="flex-row gap-2">
          <View className="flex-1 rounded-small-card bg-neutrals-black/40 p-3">
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-neutrals-white/80">
              No EMIs. Interest @
            </Text>
            <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-brand-accent">
              9.99%{' '}
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%]">
                p.a.*
              </Text>
            </Text>
          </View>

          <View className="flex-1 rounded-small-card bg-neutrals-black/40 p-3">
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-neutrals-white/80">
              Borrow upto
            </Text>
            <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-brand-accent">
              50%{' '}
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-neutrals-white/80">
                of SIP
              </Text>
            </Text>
          </View>
        </View>

        {/* Bottom: instant-cash chip + T&C */}
        <View className="gap-2">
          <View className="flex-row items-center gap-2">
            <View className="h-4 w-1 rounded-pill bg-brand-accent" />
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-brand-accent">
              Instant cash in 10 minutes
            </Text>
          </View>

          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-neutrals-white/50">
            *T&amp;C apply
          </Text>
        </View>
      </View>
    </View>
  );
}
