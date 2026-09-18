import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useHaptics } from '@/lib/haptics';
import {
  ACTIVITY_CADENCES,
  CADENCE_LABEL,
  type ActivityKindFilter,
} from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { SlidersHorizontal } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';

function Pill({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  const empty = count === 0;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      className={cn(
        'h-10 items-center justify-center rounded-pill border px-3.5',
        active
          ? 'border-brand-accent bg-brand-accent'
          : 'border-border bg-bg-card',
      )}
      onPress={onPress}
    >
      <Text
        className={cn(
          'font-mulish-bold text-mobile-secondary-text leading-[150%]',
          active
            ? 'text-text-on-accent'
            : empty
              ? 'text-text-secondary'
              : 'text-text-primary',
        )}
        numberOfLines={1}
      >
        <Numerals className="font-mulish-bold">{`${label} (${count})`}</Numerals>
      </Text>
    </Pressable>
  );
}

/**
 * `All (4)` `Daily (1)` `Monthly (3)` `One-time (0)`, then the filter button.
 *
 * Every pill states its own count — every listed order of that cadence, any
 * status — so the numbers do not move when the selection or the status
 * filter does. A pill with nothing in it stays, greyed: the cadence is on
 * offer even when the user has none of it.
 */
export function KindPills({
  counts,
  selected,
  filtered,
  onSelect,
  onOpenFilter,
}: {
  counts: Record<ActivityKindFilter, number>;
  selected: ActivityKindFilter;
  /** Something beyond the pills narrows or reorders the list. */
  filtered: boolean;
  onSelect: (next: ActivityKindFilter) => void;
  onOpenFilter: () => void;
}) {
  const { selection } = useHaptics();
  const pick = (next: ActivityKindFilter) => {
    if (next === selected) return;
    selection();
    onSelect(next);
  };

  return (
    <View className="w-full flex-row items-center gap-2">
      <ScrollView
        horizontal
        className="min-w-0 flex-1"
        contentContainerClassName="flex-row items-center gap-2"
        showsHorizontalScrollIndicator={false}
      >
        <Pill
          active={selected === 'all'}
          count={counts.all}
          label="All"
          onPress={() => pick('all')}
        />
        {ACTIVITY_CADENCES.map((cadence) => (
          <Pill
            key={cadence}
            active={selected === cadence}
            count={counts[cadence]}
            label={CADENCE_LABEL[cadence]}
            onPress={() => pick(cadence)}
          />
        ))}
      </ScrollView>

      <Pressable
        accessibilityLabel="Filter and sort"
        accessibilityRole="button"
        className={cn(
          'size-10 shrink-0 items-center justify-center rounded-full border bg-bg-card',
          filtered ? 'border-brand-secondary' : 'border-border',
        )}
        onPress={onOpenFilter}
      >
        <NativeWindLucideIcon
          className={filtered ? 'text-brand-secondary' : 'text-text-primary'}
          icon={SlidersHorizontal}
          size={16}
        />
        {filtered ? (
          <View className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-brand-accent" />
        ) : null}
      </Pressable>
    </View>
  );
}
