import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Tag } from './Tag';
import { AxisTrustLogo, IciciTrustLogo, SbiTrustLogo } from './TrustBankLogos';

export interface TrustStripProps {
  className?: string;
  /** Leading avatar initials — Figma defaults: N, V. */
  avatars?: [string, string];
}

function AvatarInitial({
  initial,
  className,
}: {
  initial: string;
  className?: string;
}) {
  return (
    <View
      className={cn(
        'size-5 items-center justify-center rounded-full border border-text-secondary',
        className,
      )}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-text-primary',
        })}
      >
        {initial}
      </Text>
    </View>
  );
}

function BankLogo({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn('size-5 overflow-hidden rounded-full', className)}>{children}</View>
  );
}

/**
 * BM Design social proof block — user count, compliance tags, partner logos.
 * Used on mobile number and OTP onboarding screens.
 */
export function TrustStrip({
  className,
  avatars = ['N', 'V'],
}: TrustStripProps) {
  return (
    <View className={cn('w-full gap-space-16', className)}>
      <View className="w-full flex-row items-center gap-space-8 rounded-3xl border border-border-subtle bg-bg-surface-alt px-[10px] py-space-8">
        <View className="flex-row items-center">
          <AvatarInitial
            className="-mr-space-8 bg-flow-borrow-slate"
            initial={avatars[0]}
          />
          <AvatarInitial className="bg-semantic-warning" initial={avatars[1]} />
        </View>
        <Text
          className={cn(
            'min-w-0 flex-1',
            textStyleClassName(mobileTextStyles.body),
          )}
        >
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-brand-secondary',
            })}
          >
            5Cr+
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            {' '}
            Indians already growing wealth
          </Text>
        </Text>
      </View>

      <View className="flex-row flex-wrap items-center gap-space-8">
        <Tag icon={<Text className="text-brand-icons">✦</Text>}>SEBI compliant</Tag>
        <Tag icon={<Text className="text-brand-icons">✦</Text>}>RBI compliant</Tag>
        <View className="flex-row items-center">
          <BankLogo className="-mr-[4.5px] z-[3]">
            <IciciTrustLogo />
          </BankLogo>
          <BankLogo className="-mr-[4.5px] z-[2]">
            <SbiTrustLogo />
          </BankLogo>
          <BankLogo className="z-[1]">
            <AxisTrustLogo />
          </BankLogo>
        </View>
      </View>
    </View>
  );
}
