import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import {
  ACTIVITY_SORTS,
  type ActivitySort,
  type ActivityStatusFilter,
  type ActivityStatusOption,
} from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      className={cn(
        'h-10 items-center justify-center rounded-pill border px-4',
        active
          ? 'border-text-primary bg-text-primary'
          : 'border-border bg-bg-card',
      )}
      onPress={onPress}
    >
      <Text
        className={cn(
          'font-mulish-bold text-mobile-secondary-text leading-[150%]',
          active ? 'text-bg-card' : 'text-text-primary',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Group({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View className="w-full gap-2">
      <Text className="font-mulish text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
        {label}
      </Text>
      <View className="w-full flex-row flex-wrap gap-2">{children}</View>
    </View>
  );
}

export function FilterSheet({
  open,
  statuses,
  status,
  sort,
  filtered,
  onStatus,
  onSort,
  onClear,
  onClose,
}: {
  open: boolean;
  statuses: readonly ActivityStatusOption[];
  status: ActivityStatusFilter;
  sort: ActivitySort;
  filtered: boolean;
  onStatus: (next: ActivityStatusFilter) => void;
  onSort: (next: ActivitySort) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  return (
    <Drawer open={open} onClose={onClose}>
      <View className="gap-5 pb-2">
        <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
          Filter and sort
        </Text>

        <Group label="Show">
          {statuses.map((item) => (
            <Chip
              key={item.key}
              active={status === item.key}
              label={item.label}
              onPress={() => onStatus(item.key)}
            />
          ))}
        </Group>

        <Group label="Sort by">
          {ACTIVITY_SORTS.map((item) => (
            <Chip
              key={item.key}
              active={sort === item.key}
              label={item.label}
              onPress={() => onSort(item.key)}
            />
          ))}
        </Group>

        <View className="w-full gap-2">
          <Button size="lg" widthStyle="fill" onPress={onClose}>
            Apply
          </Button>
          {filtered ? (
            <Button
              size="lg"
              variant="secondary"
              widthStyle="fill"
              onPress={onClear}
            >
              Clear filters
            </Button>
          ) : null}
        </View>
      </View>
    </Drawer>
  );
}
