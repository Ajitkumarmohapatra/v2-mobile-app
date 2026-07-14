import { Chip } from '@/components/app/wealth/sip/invest/create/chip';
import { cn } from '@/lib/utils';
import { ScrollView, Text, View } from 'react-native';

export interface GoalOption {
  id: string;
  label: string;
  icon?: string;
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
        contentContainerClassName="gap-1 px-space-8"
        showsHorizontalScrollIndicator={false}
      >
        {showAddGoal ? (
          <Chip placeholder onPress={onAddGoalPress}>
            Add goal
          </Chip>
        ) : null}
        {goals.map((goal) => (
          <Chip
            key={goal.id}
            icon={
              goal.icon ? (
                <Text style={{ fontSize: 12, lineHeight: 12 }}>
                  {goal.icon}
                </Text>
              ) : undefined
            }
            selected={goal.id === selectedId}
            onPress={() => onSelect?.(goal.id)}
          >
            {goal.label}
          </Chip>
        ))}
      </ScrollView>
    </View>
  );
}
