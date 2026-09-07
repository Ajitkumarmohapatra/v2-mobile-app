import type { BankAccountResponseDto } from '@/api/types/user.types';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { Badge } from '@/components/ui-v2/badge';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { BankLogo } from '@/lib/wealth/bank-branding';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import type { BankVerificationUiState } from '@/lib/wealth/bank-verification-status';
import { Ionicons } from '@expo/vector-icons';
import { Check } from 'lucide-react-native/icons';
import { Pressable, Text, View } from 'react-native';

export interface BankAccountItem {
  id: string;
  holderName: string;
  bankName: string;
  bankAcc: string;
  logo: BankLogo;
  verified: boolean;
  /**
   * Verification state from core-server. Optional so existing callers keep the
   * plain verified / not-verified reading; when present the tag distinguishes
   * "still being checked" from "we could not verify this".
   */
  verificationState?: BankVerificationUiState;
}

export interface BankAccountCardProps {
  account: BankAccountItem;
  selected?: boolean;
  disabled?: boolean;
  className?: string;
  onPress?: () => void;
}

function VerifiedTag() {
  const colors = useThemeColors();

  return (
    <Badge
      icon={
        <Check color={colors.semantic.success} size={12} strokeWidth={1.6} />
      }
      shape="pill"
      size="xs"
      variant="success"
      className="m-0 shrink-0 items-center justify-center py-[2px]"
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
      className="shrink-0"
    >
      Not verified
    </Badge>
  );
}

function VerifyingTag() {
  const colors = useThemeColors();

  return (
    <Badge
      icon={<Ionicons color={colors.semantic.info} name="time" size={12} />}
      shape="pill"
      size="xs"
      variant="info"
      className="shrink-0"
    >
      Verifying
    </Badge>
  );
}

function VerificationFailedTag() {
  const colors = useThemeColors();

  return (
    <Badge
      icon={
        <Ionicons color={colors.semantic.error} name="close-circle" size={12} />
      }
      shape="pill"
      size="xs"
      variant="destructive"
      className="shrink-0"
    >
      Not verified
    </Badge>
  );
}

/**
 * One tag per verification state.
 *
 * `not_started` deliberately reads the same as `verifying`: to the user nothing
 * has happened yet either way, and the screen requests the missing run itself.
 */
function VerificationTag({ account }: { account: BankAccountItem }) {
  if (account.verified) return <VerifiedTag />;
  switch (account.verificationState) {
    case 'failed':
      return <VerificationFailedTag />;
    case 'verifying':
    case 'not_started':
      return <VerifyingTag />;
    default:
      return <UnverifiedTag />;
  }
}

function SelectionIndicator({ selected }: { selected: boolean }) {
  const colors = useThemeColors();

  if (selected) {
    return (
      <View className="size-6 shrink-0 items-center justify-center rounded-full bg-[#017AFF]">
        <Check color={colors.neutrals.white} size={12} strokeWidth={5} />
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
  selected = false,
  disabled = false,
  className,
  onPress,
}: BankAccountCardProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'radio' : undefined}
      accessibilityState={{
        disabled,
        selected,
        checked: onPress ? selected : undefined,
      }}
      className={cn(
        'w-full items-start  rounded-xl bg-bg-card p-4',
        className,
        disabled && 'opacity-60',
      )}
      disabled={disabled || !onPress}
      onPress={onPress}
    >
      <View className="w-full flex-row items-center gap-3">
        <BankLogoBadge logo={account.logo} size={32} />
        <View className="min-w-0 flex-1 flex-col gap-1">
          <View className="w-full flex-row items-center justify-start gap-2">
            <Text
              className="min-w-0 shrink font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
              ellipsizeMode="head"
              numberOfLines={1}
            >
              {account.bankAcc}
            </Text>
            <VerificationTag account={account} />
          </View>
          <Text
            className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
            ellipsizeMode="tail"
            numberOfLines={1}
          >
            {account.bankName}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            {account.holderName}
          </Text>
        </View>
        {onPress || selected ? (
          <SelectionIndicator selected={selected} />
        ) : null}
      </View>
    </Pressable>
  );
}

/** Use the server's masked account number and verification state everywhere. */
export function bankCardItem(account: BankAccountResponseDto): BankAccountItem {
  return {
    id: account.id,
    holderName: account.accountHolderName,
    bankName: account.bankName,
    bankAcc: account.accountNumber,
    logo: getBankLogoSource(account.ifscCode, account.bankName),
    verified: Boolean(account.isVerified),
  };
}
