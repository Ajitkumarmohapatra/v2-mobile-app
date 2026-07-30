import { Badge } from '@/components/ui-v2/badge';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { BankLogo } from '@/lib/wealth/bank-branding';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

export interface BankAccountItem {
  id: string;
  holderName: string;
  bankLabel: string;
  /** Resolved from the account's IFSC — see lib/wealth/bank-branding. */
  logo: BankLogo;
  verified: boolean;
}

export interface BankAccountCardProps {
  account: BankAccountItem;
  selected: boolean;
  onPress: () => void;
}

const GENERIC_BANK_LOGO = require('@/assets/images/bank/bank-green.webp');

function BankLogoBadge({ logo }: { logo: BankLogo }) {
  return (
    <View className="size-9 shrink-0 items-center justify-center rounded-full border border-border bg-neutrals-white p-[7px]">
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={logo ?? GENERIC_BANK_LOGO}
        style={{ width: 22, height: 22 }}
      />
    </View>
  );
}

function VerifiedTag() {
  const colors = useThemeColors();

  return (
    <Badge
      icon={
        <Ionicons
          color={colors.semantic.success}
          name="checkmark-circle"
          size={12}
        />
      }
      shape="pill"
      size="xs"
      variant="success"
    >
      Verified
    </Badge>
  );
}

function UnverifiedTag() {
  const colors = useThemeColors();

  return (
    <Badge
      icon={
        <Ionicons
          color={colors.semantic.warning}
          name="alert-circle"
          size={12}
        />
      }
      shape="pill"
      size="xs"
      variant="warning"
    >
      Not verified
    </Badge>
  );
}

function SelectionIndicator({ selected }: { selected: boolean }) {
  const colors = useThemeColors();

  if (selected) {
    return (
      <View className="size-5 shrink-0 items-center justify-center rounded-full bg-semantic-info">
        <Ionicons color={colors.neutrals.white} name="checkmark" size={14} />
      </View>
    );
  }

  return (
    <View
      className="size-5 shrink-0 rounded-full border-2"
      style={{ borderColor: colors.border.input }}
    />
  );
}

/** BM Design `Bank accounts card` (`4960:24834`) with verification tag. */
export function BankAccountCard({
  account,
  selected,
  onPress,
}: BankAccountCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      className={cn(
        'w-full rounded-small-card bg-bg-card p-space-16',
        selected && 'border border-border-accent',
      )}
      onPress={onPress}
    >
      <View className="w-full flex-row items-center gap-space-8">
        <BankLogoBadge logo={account.logo} />
        <View className="min-w-0 flex-1 flex-col gap-space-4">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
            ellipsizeMode="tail"
            numberOfLines={1}
          >
            {account.holderName}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
            ellipsizeMode="tail"
            numberOfLines={1}
          >
            {account.bankLabel}
          </Text>
          <View className="flex-row">
            {account.verified ? <VerifiedTag /> : <UnverifiedTag />}
          </View>
        </View>
        <SelectionIndicator selected={selected} />
      </View>
    </Pressable>
  );
}
