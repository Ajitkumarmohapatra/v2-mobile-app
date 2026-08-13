import { Chip } from '@/components/app/wealth/sip/invest/create/chip';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { haptics } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

export interface GoalOption {
  id: string;
  label: string;
  icon?: LucideIcon;
}

export interface GoalsPickerProps {
  goals: GoalOption[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  onAddGoalPress?: () => void;
  /** Show the leading “Add goal” placeholder chip. Default `true`. */
  showAddGoal?: boolean;
  className?: string;
}

/** BM Design `Goals` — horizontal goal chips with add-goal pill. */
export function GoalsPicker({
  goals,
  selectedId,
  onSelect,
  onAddGoalPress,
  showAddGoal = true,
  className,
}: GoalsPickerProps) {
  return (
    <View className={cn('w-full', className)}>
      <ScrollView
        horizontal
        contentContainerClassName="gap-1"
        showsHorizontalScrollIndicator={false}
      >
        {showAddGoal ? (
          <Chip placeholder onPress={onAddGoalPress}>
            Add goal
          </Chip>
        ) : null}
        {goals.map((goal) => {
          const selected = goal.id === selectedId;
          return (
            <Chip
              key={goal.id}
              icon={
                goal.icon ? (
                  <NativeWindLucideIcon
                    className={
                      selected
                        ? 'text-text-highlighted-text'
                        : 'text-text-primary'
                    }
                    icon={goal.icon}
                    size={12}
                  />
                ) : undefined
              }
              selected={selected}
              onPress={() => {
                if (selected) return;
                haptics.selection();
                onSelect?.(goal.id);
              }}
              className="bg-bg-chip font-mulish-bold text-text-highlighted-text"
            >
              {goal.label}
            </Chip>
          );
        })}
      </ScrollView>
    </View>
  );
}
