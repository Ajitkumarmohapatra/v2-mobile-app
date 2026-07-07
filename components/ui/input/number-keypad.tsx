import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

const KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'backspace'],
] as const;

/** Figma fixed width for keypad columns 2 & 3 on a 358px row. */
const SIDE_KEY_WIDTH = 114;

export interface NumberKeypadProps {
  onKeyPress: (key: string) => void;
  onBackspace?: () => void;
  footer?: ReactNode;
  className?: string;
}

function KeyCell({
  keyId,
  columnIndex,
  onPress,
}: {
  keyId: (typeof KEYS)[number][number];
  columnIndex: number;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const isUtility = keyId === '.' || keyId === 'backspace';

  return (
    <Pressable
      accessibilityLabel={keyId === 'backspace' ? 'Backspace' : keyId}
      accessibilityRole="button"
      className={cn(
        'h-12 items-center justify-center rounded-small-card',
        columnIndex === 0 ? 'min-w-0 flex-1' : 'w-[114px] shrink-0',
        isUtility ? 'bg-bg-chip' : 'border border-border-subtle bg-bg-elevated',
      )}
      style={columnIndex > 0 ? { width: SIDE_KEY_WIDTH } : undefined}
      onPress={onPress}
    >
      {keyId === 'backspace' ? (
        <Ionicons
          color={colors.text.secondary}
          name="backspace-outline"
          size={24}
        />
      ) : (
        <Text
          className={textStyleClassName(mobileTextStyles.h1Numbers, {
            colorClass: isUtility ? 'text-text-secondary' : 'text-text-primary',
          })}
        >
          {keyId}
        </Text>
      )}
    </Pressable>
  );
}

/** BM Design `Number Keypad` — 3×4 grid with decimal, zero, backspace. */
export function NumberKeypad({
  onKeyPress,
  onBackspace,
  footer,
  className,
}: NumberKeypadProps) {
  const handlePress = (key: (typeof KEYS)[number][number]) => {
    if (key === 'backspace') {
      onBackspace?.();
      return;
    }
    onKeyPress(key);
  };

  return (
    <View
      className={cn(
        'w-full gap-space-16 bg-bg-card px-space-16 pb-space-32 pt-space-8',
        className,
      )}
    >
      <View className="gap-0.5">
        {KEYS.map((row) => (
          <View key={row.join('-')} className="flex-row gap-0.5">
            {row.map((key, columnIndex) => (
              <KeyCell
                key={key}
                columnIndex={columnIndex}
                keyId={key}
                onPress={() => handlePress(key)}
              />
            ))}
          </View>
        ))}
      </View>

      {footer}
    </View>
  );
}
