import { useHaptics } from '@/lib/haptics';
import type {
  ActivityCadenceBucket,
  ActivityCadenceKey,
} from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

/**
 * The Daily / Monthly selector.
 *
 * Each tab states its own count — every SIP of that cadence, whatever its
 * status — so the number here does not move when the section filter does. A
 * count that shrank on filtering would read as SIPs disappearing.
 */
export function ActivityCadenceTabs({
  buckets,
  selected,
  onSelect,
}: {
  buckets: ActivityCadenceBucket[];
  selected: ActivityCadenceKey;
  onSelect: (next: ActivityCadenceKey) => void;
}) {
  const { selection } = useHaptics();

  return (
    <View className="w-full flex-row items-center gap-2">
      {buckets.map((bucket) => {
        const isActive = bucket.key === selected;
        return (
          <Pressable
            key={bucket.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            className={cn(
              'flex-1 items-center justify-center rounded-pill px-3 py-2',
              isActive ? 'bg-brand-accent' : 'bg-bg-chip',
            )}
            onPress={() => {
              if (isActive) return;
              selection();
              onSelect(bucket.key);
            }}
          >
            <Text
              className={cn(
                'font-mulish-bold text-mobile-secondary-text leading-[150%]',
                isActive ? 'text-text-on-accent' : 'text-text-secondary',
              )}
              numberOfLines={1}
            >
              {`${bucket.tabLabel} (${bucket.items.length})`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
