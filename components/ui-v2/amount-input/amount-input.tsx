import { cn } from '@/lib/utils';
import { useCallback, useMemo, useState } from 'react';
import { Text, TextInput, View, type LayoutChangeEvent } from 'react-native';

const DEFAULT_MAX_DIGITS = 9;

const DEFAULT_FONT_SIZE = 32;

const DEFAULT_MIN_FONT_SIZE = 16;

const LINE_RATIO = 1.2;

const DIGIT_RATIO = 0.62;
const COMMA_RATIO = 0.3;
const SYMBOL_RATIO = 0.6;

/** Suffix renders at this fraction of the fitted amount size. */
const SUFFIX_SCALE = 0.42;

/** Centre-to-baseline distance per point of font size; drops the suffix onto the amount's baseline. */
const BASELINE_FROM_CENTER = 0.35;

const CARET_SLACK = 4;

function measureRatio(text: string) {
  let ratio = 0;
  for (const char of text) {
    ratio += char === ',' ? COMMA_RATIO : DIGIT_RATIO;
  }
  return ratio;
}

export interface AmountInputProps {
  value: number;
  onValueChange: (value: number, digits: string) => void;
  maxDigits?: number;
  fontSize?: number;
  minFontSize?: number;
  symbol?: string;
  suffix?: string;
  underline?: boolean;
  editable?: boolean;
  placeholder?: string;
  accessibilityLabel?: string;
  className?: string;
  textClassName?: string;
  /** Suffix keeps its own colour, so tinting the amount leaves it alone. */
  suffixClassName?: string;
  testID?: string;
  onFocus?: () => void;
  onBlur?: () => void;
}

export function AmountInput({
  value,
  onValueChange,
  maxDigits = DEFAULT_MAX_DIGITS,
  fontSize = DEFAULT_FONT_SIZE,
  minFontSize = DEFAULT_MIN_FONT_SIZE,
  symbol = '₹',
  suffix,
  underline = true,
  editable = true,
  placeholder,
  accessibilityLabel = 'Amount',
  className,
  textClassName,
  suffixClassName,
  testID,
  onFocus,
  onBlur,
}: AmountInputProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const [availableWidth, setAvailableWidth] = useState(0);

  const draftValue = draft === '' ? 0 : Number(draft);
  const digits =
    editing && draftValue === value ? draft : value > 0 ? String(value) : '';

  const displayText = digits ? Number(digits).toLocaleString('en-IN') : '';

  const boxHeight = Math.round(fontSize * LINE_RATIO);

  const { fittedSize, fieldWidth } = useMemo(() => {
    const textRatio = Math.max(measureRatio(displayText), DIGIT_RATIO);
    const suffixRatio = suffix ? measureRatio(suffix) * SUFFIX_SCALE : 0;
    const totalRatio = textRatio + SYMBOL_RATIO + suffixRatio;
    const fitted =
      availableWidth > 0
        ? Math.min(fontSize, (availableWidth - CARET_SLACK) / totalRatio)
        : fontSize;
    const size = Math.max(minFontSize, fitted);
    return { fittedSize: size, fieldWidth: size * textRatio + CARET_SLACK };
  }, [availableWidth, displayText, fontSize, minFontSize, suffix]);

  const symbolStyle = useMemo(
    () => ({ fontSize: fittedSize, height: boxHeight, lineHeight: boxHeight }),
    [boxHeight, fittedSize],
  );

  const suffixStyle = useMemo(
    () => ({
      fontSize: fittedSize * SUFFIX_SCALE,
      height: boxHeight,
      lineHeight: boxHeight,
      // Paint-level only, so the row height and underline gap stay the amount's.
      transform: [
        {
          translateY: fittedSize * (1 - SUFFIX_SCALE) * BASELINE_FROM_CENTER,
        },
      ],
    }),
    [boxHeight, fittedSize],
  );

  const fieldStyle = useMemo(
    () => ({
      fontSize: fittedSize,
      height: boxHeight,
      width: fieldWidth,
      padding: 0,
      textAlignVertical: 'center' as const,
      includeFontPadding: false,
    }),
    [boxHeight, fieldWidth, fittedSize],
  );

  const onRowLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setAvailableWidth((current) => (current === next ? current : next));
  }, []);

  const handleChangeText = useCallback(
    (next: string) => {
      const entered = next.replace(/\D/g, '').slice(0, maxDigits);
      setDraft(entered);
      onValueChange(entered ? Number(entered) : 0, entered);
    },
    [maxDigits, onValueChange],
  );

  const handleFocus = useCallback(() => {
    setDraft(value > 0 ? String(value) : '');
    setEditing(true);
    onFocus?.();
  }, [onFocus, value]);

  const handleBlur = useCallback(() => {
    setEditing(false);
    onBlur?.();
  }, [onBlur]);

  const typeClass = cn('font-mulish-bold text-text-primary', textClassName);

  return (
    <View
      className={cn('min-w-0 flex-1 flex-row justify-center', className)}
      onLayout={onRowLayout}
    >
      <View
        className={cn(
          'min-w-0 flex-row',
          underline && 'border-b-2 border-text-primary',
        )}
        style={{ height: boxHeight }}
      >
        <Text className={typeClass} style={symbolStyle}>
          {symbol}
        </Text>
        <TextInput
          accessibilityLabel={accessibilityLabel}
          className={cn('text-center', typeClass)}
          editable={editable}
          inputMode="numeric"
          keyboardType="number-pad"
          maxLength={maxDigits + 3}
          placeholder={placeholder}
          style={fieldStyle}
          testID={testID}
          textAlign="center"
          value={displayText}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
        />
        {suffix ? (
          <Text
            className={cn(
              'shrink-0 font-mulish-bold text-text-primary',
              suffixClassName,
            )}
            numberOfLines={1}
            style={suffixStyle}
          >
            {suffix}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
