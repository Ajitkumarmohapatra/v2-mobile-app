import { Button } from '@/components/ui-v2/button';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import {
  NEW_NOMINEE_KEY,
  type NomineeSplitRow,
} from '@/lib/wealth/nominee-split';
import { Check, RotateCcw } from 'lucide-react-native';
import { Text, View } from 'react-native';

export interface NomineeSplitCardProps {
  splitRows: NomineeSplitRow[];

  subjectKey: string;
  totalAllocation: number;
  error?: string;

  isDefaultSplit: boolean;
  disabled: boolean;
  onShareChange: (key: string, value: string) => void;
  onResetShares: () => void;
}

export function NomineeSplitCard({
  splitRows,
  subjectKey,
  totalAllocation,
  error,
  isDefaultSplit,
  disabled,
  onShareChange,
  onResetShares,
}: NomineeSplitCardProps) {
  const isBalanced = totalAllocation === 100 && !error;

  return (
    <View className="w-full gap-4 rounded-xl border border-border bg-bg-card px-4 py-6">
      <View className="w-full gap-1">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          How your holding is split
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          Change any share and the ones you have not set adjust to keep the
          total at 100%.
        </Text>
      </View>

      {splitRows.map((row) => {
        const isSubject = row.key === subjectKey;
        return (
          <View
            key={row.key}
            className="w-full flex-row items-center justify-between gap-3"
          >
            <View className="min-w-0 flex-1">
              <Text
                className={cn(
                  'font-mulish text-mobile-body-text leading-[150%] text-text-primary',
                  isSubject && 'font-mulish-bold',
                )}
                numberOfLines={1}
              >
                {row.name}
              </Text>
              {isSubject ? (
                <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                  {row.key === NEW_NOMINEE_KEY ? 'Being added now' : 'Editing'}
                </Text>
              ) : null}
            </View>
            <View className="w-24">
              <TextInput
                accessibilityLabel={`Share for ${row.name}`}
                disabled={disabled}
                maxLength={3}
                messageSpace="collapse"
                suffix="%"
                validation="external"
                value={row.allocation}
                variant="numeric"
                onChangeText={(value) => onShareChange(row.key, value)}
              />
            </View>
          </View>
        );
      })}

      <View className="w-full flex-row items-center justify-between gap-3 border-t border-border-subtle pt-4">
        <View className="flex-row items-center gap-2">
          {isBalanced ? (
            <NativeWindLucideIcon
              className="text-brand-secondary"
              icon={Check}
              size={16}
              strokeWidth={3}
            />
          ) : null}
          <Text
            className={cn(
              'font-mulish text-mobile-body-text leading-[150%]',
              isBalanced ? 'text-text-primary' : 'text-semantic-warning',
            )}
          >
            Total <Numerals>{`${totalAllocation}%`}</Numerals>
          </Text>
        </View>
        <Button
          icon={RotateCcw}
          iconPosition="left"
          size="sm"
          status={disabled || isDefaultSplit ? 'disabled' : 'default'}
          variant="outline"
          onPress={onResetShares}
        >
          Reset split
        </Button>
      </View>

      {error ? (
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
