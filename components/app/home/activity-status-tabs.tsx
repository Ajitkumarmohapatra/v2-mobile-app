import { useHaptics } from '@/lib/haptics';
import {
  ACTIVITY_STATUS_KEYS,
  ACTIVITY_STATUS_LABEL,
  type ActivityStatusKey,
} from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

/**
 * The Active / Paused / Cancelled selector.
 *
 * Each tab states its own count, so the user can see a bucket is empty without
 * opening it — the point of the row is to answer "is anything paused?" at a
 * glance, not to make that a two-tap question.
 */
export function ActivityStatusTabs({
  counts,
  selected,
  onSelect,
}: {
  counts: Record<ActivityStatusKey, number>;
  selected: ActivityStatusKey;
  onSelect: (next: ActivityStatusKey) => void;
}) {
  const { selection } = useHaptics();

  return (
    <View className="w-full flex-row items-center gap-2">
      {ACTIVITY_STATUS_KEYS.map((key) => {
        const isActive = key === selected;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            className={cn(
              'flex-1 items-center justify-center rounded-pill px-3 py-2',
              isActive ? 'bg-brand-accent' : 'bg-bg-chip',
            )}
            onPress={() => {
              if (isActive) return;
              selection();
              onSelect(key);
            }}
          >
            <Text
              className={cn(
                'font-mulish-bold text-mobile-secondary-text leading-[150%]',
                isActive ? 'text-text-on-accent' : 'text-text-secondary',
              )}
              numberOfLines={1}
            >
              {`${ACTIVITY_STATUS_LABEL[key]} (${counts[key]})`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
