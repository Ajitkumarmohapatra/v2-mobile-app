import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { haptics } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import * as Clipboard from 'expo-clipboard';
import { Check, Copy } from 'lucide-react-native';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

/** What a row shows when the backend published no value for it. */
const MISSING_VALUE = '--';

/** How long the copy button stays ticked after a successful copy. */
const COPIED_FEEDBACK_MS = 1500;

export interface TransactionDetailRow {
  key: string;
  label: string;
  /** Null renders as `--` rather than an omitted row: absence is information. */
  value: string | null;
  /** Adds a copy control. Ignored when `value` is null. */
  copyable?: boolean;
  /** Draws the value as a pill (the goal chip). */
  chip?: boolean;
  multiline?: boolean;
}

function CopyButton({
  label,
  value,
  onCopied,
}: {
  label: string;
  value: string;
  onCopied?: (label: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A row can unmount while its tick is still pending — clearing on unmount is
  // what stops a state update landing on a screen the user already left.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(() => {
    void Clipboard.setStringAsync(value)
      .then(() => {
        haptics.success();
        onCopied?.(label);
        setCopied(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
      })
      // The clipboard is a convenience. A denied or unavailable one must not
      // surface as an error on a screen that is only reporting a transaction.
      .catch(() => undefined);
  }, [label, onCopied, value]);

  return (
    <Pressable
      accessibilityLabel={copied ? `${label} copied` : `Copy ${label}`}
      accessibilityRole="button"
      hitSlop={8}
      onPress={copy}
    >
      <NativeWindLucideIcon
        className={copied ? 'text-semantic-success' : 'text-brand-secondary'}
        icon={copied ? Check : Copy}
        size={16}
      />
    </Pressable>
  );
}

function DetailRow({
  row,
  onCopied,
}: {
  row: TransactionDetailRow;
  onCopied?: (label: string) => void;
}) {
  const value = row.value?.trim() || null;

  return (
    <View className="w-full flex-row items-center justify-between gap-3 py-3">
      <Text className="shrink-0 font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        {row.label}
      </Text>

      <View className="min-w-0 flex-1 flex-row items-center justify-end gap-2">
        {row.chip && value ? (
          <View className="shrink rounded-pill border border-border-input bg-bg-input-field px-3 py-1">
            <Text
              className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary"
              numberOfLines={1}
            >
              {value}
            </Text>
          </View>
        ) : (
          <Text
            className={cn(
              'min-w-0 shrink text-right font-mulish-bold text-mobile-body-text leading-[150%]',
              value ? 'text-text-primary' : 'text-text-tertiary',
            )}
            numberOfLines={row.multiline ? undefined : 1}
          >
            <Numerals className="font-mulish-bold">
              {value ?? MISSING_VALUE}
            </Numerals>
          </Text>
        )}

        {row.copyable && value ? (
          <CopyButton label={row.label} onCopied={onCopied} value={value} />
        ) : null}
      </View>
    </View>
  );
}

/**
 * The `Details` list — folio, transaction id, units, NAV, bank, goal.
 *
 * Every row is drawn even when its value is absent, so a failed order visibly
 * has no folio and no units rather than quietly showing a shorter list that
 * looks like a different kind of transaction.
 */
export function TransactionDetailRows({
  rows,
  onCopied,
}: {
  rows: TransactionDetailRow[];
  onCopied?: (label: string) => void;
}) {
  return (
    <View className="w-full">
      {rows.map((row, index) => (
        <Fragment key={row.key}>
          <DetailRow onCopied={onCopied} row={row} />
          {index === rows.length - 1 ? null : (
            <View className="h-px w-full bg-border-subtle" />
          )}
        </Fragment>
      ))}
    </View>
  );
}
