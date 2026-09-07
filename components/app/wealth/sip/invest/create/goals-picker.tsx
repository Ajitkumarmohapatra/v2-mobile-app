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
  showAddGoal?: boolean;
  className?: string;
}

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
        className="shrink-0 grow-0"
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
                      selected ? 'text-neutrals-white' : 'text-text-primary'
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
            >
              {goal.label}
            </Chip>
          );
        })}
      </ScrollView>
    </View>
  );
}
