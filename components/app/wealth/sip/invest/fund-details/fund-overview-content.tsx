import type { FundFact, FundManager } from '@/api/types/wealth';
import { RiskMeterCard } from '@/components/app/wealth/sip/invest/fund-details/risk-meter-card';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { Image, type ImageSource } from 'expo-image';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

const MANAGER_AVATAR: ImageSource = require('@/assets/images/wealth/fund-manager-avatar.png');

/**
 * The four facts the overview grid shows, in order.
 *
 * They live in `details`, not `stats` — the fact sheet keeps fund house,
 * category, minimums and load in the long list, while `stats` carries size /
 * expense / NAV / rating. Labels are matched, not indexed, because the curated
 * list has no guaranteed order.
 */
const GRID_FACTS: { match: RegExp; label: string }[] = [
  { match: /fund\s*house|amc/i, label: 'Fund house' },
  { match: /category/i, label: 'Category' },
  { match: /min(imum)?\s*sip/i, label: 'Minimum SIP' },
  { match: /exit\s*load/i, label: 'Exit load' },
];

/** Pull the grid's four rows out of the fact sheet, skipping any it omits. */
function gridFacts(details: FundFact[], stats: FundFact[]): FundFact[] {
  const pool = details.length ? details : stats;
  const picked = GRID_FACTS.flatMap(({ match, label }) => {
    const row = pool.find((fact) => match.test(fact.label));
    return row ? [{ label, value: row.value }] : [];
  });
  // A fact sheet that words every label differently still gets a grid.
  return picked.length ? picked : pool.slice(0, 4);
}

export interface FundOverviewContentProps {
  about: string;
  /** Hidden entirely when the fact sheet has no manager block. */
  manager?: FundManager | null;
  /** `summary.riskProfile` — drives the riskometer. */
  riskProfile?: string | null;
  stats?: FundFact[];
  /** The long fact list; the summary grid is built from it. */
  details?: FundFact[];
}

function InfoCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View
      className={cn(
        'w-full gap-space-8 rounded-small-card border border-border bg-bg-card p-space-16',
        className,
      )}
    >
      {children}
    </View>
  );
}

function CardHeading({ children }: { children: ReactNode }) {
  return (
    <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
      {children}
    </Text>
  );
}

function StatCard({ label, value }: FundFact) {
  return (
    <View className="w-full gap-1 rounded-small-card border border-border bg-bg-card p-space-16">
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
        <Numerals className="font-mulish-bold">{value}</Numerals>
      </Text>
    </View>
  );
}

/** Overview tab body from Figma `4960:22276`. */
export function FundOverviewContent({
  about,
  manager,
  riskProfile,
  stats = [],
  details = [],
}: FundOverviewContentProps) {
  const facts = gridFacts(details, stats);

  return (
    <View className="w-full gap-space-16">
      <InfoCard>
        <CardHeading>About this fund</CardHeading>
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          <Numerals>{about}</Numerals>
        </Text>
      </InfoCard>

      {manager ? (
        <InfoCard>
          <CardHeading>Fund manager</CardHeading>
          <View className="w-full flex-row items-center gap-space-8">
            <Image
              accessibilityIgnoresInvertColors
              contentFit="cover"
              source={MANAGER_AVATAR}
              style={{ width: 40, height: 40, borderRadius: 20 }}
            />
            <View className="min-w-0 flex-1 gap-0.5">
              <Text
                className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
                numberOfLines={1}
              >
                {manager.name}
              </Text>
              <Text
                className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
                numberOfLines={2}
              >
                <Numerals>{manager.bio}</Numerals>
              </Text>
            </View>
            {/* Only when the sheet states the figure — the badge is not
                inferred from prose in the bio. */}
            {manager.yearsExp != null ? (
              <View className="shrink-0 items-center rounded-button bg-brand-accent/30 px-space-12 py-space-8">
                <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text">
                  {manager.yearsExp}+
                </Text>
                <Text className="font-mulish-bold text-mobile-tertiary-text leading-[150%] text-text-primary">
                  YRS EXP.
                </Text>
              </View>
            ) : null}
          </View>
        </InfoCard>
      ) : null}

      {riskProfile ? <RiskMeterCard riskProfile={riskProfile} /> : null}

      {facts.length > 0 ? (
        <View className="w-full flex-row flex-wrap gap-space-8">
          {facts.map((fact, index) => (
            <View key={`${fact.label}-${index}`} className="w-[48%]">
              <StatCard {...fact} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
