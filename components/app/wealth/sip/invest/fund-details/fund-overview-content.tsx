import type { FundFact, FundManager } from '@/api/types/wealth';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export interface FundOverviewContentProps {
  about: string;
  /** Hidden entirely when the fact sheet has no manager block. */
  manager?: FundManager | null;
  stats?: FundFact[];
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
        'w-full gap-1 rounded-small-card border border-border bg-bg-card p-space-16',
        className,
      )}
    >
      {children}
    </View>
  );
}

function StatCard({ label, value }: FundFact) {
  return (
    <InfoCard>
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {label}
      </Text>
      <Text
        className={textStyleClassName(mobileTextStyles.body, {
          colorClass: 'text-text-primary',
        })}
        style={{ fontWeight: '700' }}
      >
        {value}
      </Text>
    </InfoCard>
  );
}

/** Initials stand-in — the API carries no manager portrait. */
function ManagerInitials({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <View className="size-9 items-center justify-center rounded-full bg-brand-accent/30">
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-highlighted-text',
        })}
        style={{ fontWeight: '700' }}
      >
        {initials}
      </Text>
    </View>
  );
}

/**
 * Overview tab body from Figma `4960:22276`.
 *
 * No riskometer gauge: the endpoint returns no risk image, position or
 * effective date, so the fixed "as on May 2025" artwork cannot be shown as
 * this fund's live risk rating.
 */
export function FundOverviewContent({
  about,
  manager,
  stats = [],
}: FundOverviewContentProps) {
  return (
    <View className="w-full gap-space-16 px-space-16">
      <InfoCard>
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          About this fund
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          {about}
        </Text>
      </InfoCard>

      {manager ? (
        <InfoCard>
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Fund manager
          </Text>
          <View className="w-full flex-row items-center gap-space-8">
            <ManagerInitials name={manager.name} />
            <View className="min-w-0 flex-1 gap-1">
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-primary',
                })}
                style={{ fontWeight: '700' }}
              >
                {manager.name}
              </Text>
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                {manager.bio}
              </Text>
            </View>
            {manager.yearsExp != null ? (
              <View className="items-center rounded-button bg-brand-accent/30 px-space-8 py-1">
                <Text
                  className={textStyleClassName(mobileTextStyles.h3, {
                    colorClass: 'text-text-highlighted-text',
                  })}
                >
                  {manager.yearsExp}
                </Text>
                <Text
                  className={textStyleClassName(mobileTextStyles.tertiary, {
                    colorClass: 'text-text-primary',
                  })}
                >
                  YRS EXP.
                </Text>
              </View>
            ) : null}
          </View>
        </InfoCard>
      ) : null}

      {stats.length > 0 ? (
        <View className="w-full flex-row flex-wrap gap-space-8">
          {stats.map((stat, index) => (
            <View key={`${stat.label}-${index}`} className="w-[48%]">
              <StatCard {...stat} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
