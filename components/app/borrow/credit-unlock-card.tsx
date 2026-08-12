import { Card } from '@/components/ui-v2/card';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export interface CreditUnlockCardProps {
  /** Amount the user has invested so far, in INR. */
  invested: number;
  /** Minimum balance required to unlock the credit line, in INR. */
  threshold: number;
}

function formatInr(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

/** Compact ₹ label (e.g. ₹25k) used for the headline. */
function formatInrCompact(value: number): string {
  if (value >= 1000) return `₹${value / 1000}k`;
  return formatInr(value);
}

const figureClass =
  'font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary';
const captionClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

export function CreditUnlockCard({
  invested,
  threshold,
}: CreditUnlockCardProps) {
  const remaining = Math.max(threshold - invested, 0);
  const progress = threshold > 0 ? Math.min(invested / threshold, 1) : 0;
  const progressPct = Math.round(progress * 100);
  const notStarted = invested <= 0;

  return (
    <Card bg="card" border contentClassName="gap-4" padding="card">
      <View className="w-full flex-row items-center justify-between">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          Unlocks at {formatInrCompact(threshold)}
        </Text>

        {notStarted ? (
          <View className="rounded-pill bg-bg-chip px-3 py-1">
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-secondary">
              Not started
            </Text>
          </View>
        ) : (
          <View className="rounded-pill bg-brand-accent px-3 py-1">
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-brand-secondary">
              {formatInr(remaining)} to go
            </Text>
          </View>
        )}
      </View>

      <View className="h-2 w-full overflow-hidden rounded-pill border border-border-accent bg-bg-page">
        <View
          className="h-full rounded-pill bg-brand-accent"
          style={{ width: `${progressPct}%` }}
        />
      </View>

      <View className="w-full flex-row items-center justify-between">
        <View>
          <Text className={figureClass}>{formatInr(invested)}</Text>
          <Text className={captionClass}>Invested</Text>
        </View>

        <Text
          className={cn(
            'font-mulish-bold text-mobile-heading-1 leading-[120%]',
            notStarted ? 'text-text-tertiary' : 'text-text-highlighted-text',
          )}
        >
          {progressPct}%
        </Text>

        <View className="items-end">
          <Text className={figureClass}>{formatInr(threshold)}</Text>
          <Text className={captionClass}>Min. balance</Text>
        </View>
      </View>
    </Card>
  );
}
