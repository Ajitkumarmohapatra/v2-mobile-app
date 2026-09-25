import type { NomineeRecord } from '@/api/types/wealth';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { formatDateOfBirth, formatIndiaMobile } from '@/lib/user-display';
import { cn } from '@/lib/utils';
import { relationshipLabel } from '@/lib/wealth/nominee';
import { Pencil, Trash2, UserRound } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

const labelClass =
  'font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary';
const valueClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-primary';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full flex-row items-start justify-between gap-3">
      <Text className={labelClass}>{label}</Text>
      <Text className={cn(valueClass, 'shrink text-right')}>
        <Numerals>{value}</Numerals>
      </Text>
    </View>
  );
}

function ActionButton({
  label,
  icon,
  tone = 'neutral',
  disabled,
  onPress,
}: {
  label: string;
  icon: typeof Pencil;
  tone?: 'neutral' | 'danger';
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={cn(
        'h-9 flex-row items-center gap-2 rounded-pill border border-border bg-bg-page px-3',
        disabled && 'opacity-50',
      )}
      disabled={disabled}
      onPress={onPress}
    >
      <NativeWindLucideIcon
        className={
          tone === 'danger' ? 'text-semantic-error' : 'text-text-primary'
        }
        icon={icon}
        size={15}
      />
      <Text
        className={cn(
          'font-mulish text-mobile-tertiary-text leading-[150%]',
          tone === 'danger' ? 'text-semantic-error' : 'text-text-primary',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function NomineeSummaryCard({
  nominee,
  index,
  nomineeCount,
  areActionsDisabled,
  onEdit,
  onRemove,
}: {
  nominee: NomineeRecord;
  index: number;
  nomineeCount: number;
  areActionsDisabled: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const shareLabel =
    nomineeCount > 1 &&
    nominee.allocation_percentage !== undefined &&
    nominee.allocation_percentage !== null
      ? `${Math.round(nominee.allocation_percentage)}%`
      : null;

  return (
    <Card bg="card" border contentClassName="w-full gap-3 px-4 py-4">
      <View className="w-full flex-row items-center gap-3">
        <View className="size-11 items-center justify-center rounded-full border border-border-strong bg-bg-page">
          <NativeWindLucideIcon
            className="text-text-primary"
            icon={UserRound}
            size={18}
          />
        </View>
        <View className="min-w-0 flex-1">
          <Text
            className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            numberOfLines={1}
          >
            {nominee.name?.trim() || `Nominee ${index + 1}`}
          </Text>
          <Text className={labelClass} numberOfLines={1}>
            {relationshipLabel(nominee.relationship)}
          </Text>
        </View>
        {shareLabel ? (
          <View className="rounded-pill bg-brand-tint-light px-3 py-1">
            <Text className="font-mulish-bold text-mobile-tertiary-text leading-[150%] text-brand-secondary">
              <Numerals>{shareLabel}</Numerals>
            </Text>
          </View>
        ) : null}
      </View>

      <View className="w-full gap-2 border-t border-border-subtle pt-3">
        <DetailRow
          label="Date of birth"
          value={formatDateOfBirth(nominee.date_of_birth)}
        />
        {nominee.pan ? <DetailRow label="PAN" value={nominee.pan} /> : null}
        {nominee.phone_number ? (
          <DetailRow
            label="Mobile"
            value={formatIndiaMobile(nominee.phone_number)}
          />
        ) : null}
        {nominee.email_address ? (
          <DetailRow label="Email" value={nominee.email_address} />
        ) : null}
        {nominee.address ? (
          <DetailRow label="Address" value={nominee.address} />
        ) : null}
      </View>

      <View className="w-full flex-row gap-2 border-t border-border-subtle pt-3">
        <ActionButton
          disabled={areActionsDisabled}
          icon={Pencil}
          label="Edit"
          onPress={onEdit}
        />
        <ActionButton
          disabled={areActionsDisabled}
          icon={Trash2}
          label="Remove"
          tone="danger"
          onPress={onRemove}
        />
      </View>
    </Card>
  );
}
