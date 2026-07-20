import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  ChevronRight,
  Globe,
  Heart,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';

export function ProfileAvatar({ initials }: { initials: string }) {
  return (
    <View className="size-20 items-center justify-center overflow-hidden rounded-full bg-brand-accent">
      {initials ? (
        <Text
          accessibilityLabel={`Profile initials ${initials}`}
          className="font-mulish-bold text-[26px] leading-none text-brand-secondary"
        >
          {initials}
        </Text>
      ) : (
        <NativeWindLucideIcon
          className="text-brand-secondary"
          icon={UserRound}
          size={36}
          strokeWidth={1.8}
        />
      )}
    </View>
  );
}

export function ProfileSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View className="w-full gap-space-12">
      <Text
        className={cn(
          textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          }),
          'font-mulish-bold',
        )}
      >
        {title}
      </Text>
      <View className="w-full gap-space-8">{children}</View>
    </View>
  );
}

export function TogglePill({ enabled }: { enabled: boolean }) {
  return (
    <View
      className={cn(
        'relative h-7 w-14 justify-center rounded-full p-1',
        enabled ? 'bg-brand-accent' : 'bg-bg-chip',
      )}
    >
      <View
        className={cn(
          'absolute size-6 rounded-full bg-bg-card shadow-card',
          enabled ? 'right-1' : 'left-1',
        )}
      />
    </View>
  );
}

export function ProfileRow({
  icon,
  label,
  value,
  rightContent,
  showArrow = true,
  loading = false,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  rightContent?: ReactNode;
  showArrow?: boolean;
  loading?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ busy: loading, disabled: loading }}
      className={cn(
        'w-full flex-row items-center rounded-large-card border border-border bg-bg-card px-space-12 py-space-8',
        loading && 'opacity-60',
      )}
      disabled={!onPress || loading}
      onPress={onPress}
    >
      <View className="mr-space-12 size-11 items-center justify-center rounded-full border border-border-strong bg-bg-page">
        <NativeWindLucideIcon
          className="text-text-primary"
          icon={icon}
          size={18}
        />
      </View>
      <Text
        className={cn(
          'font-mulish-medium min-w-0 flex-1',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          }),
        )}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View className="ml-space-8 flex-row items-center gap-space-8">
        {rightContent}
        {value ? (
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-secondary',
            })}
            numberOfLines={1}
          >
            {value}
          </Text>
        ) : null}
        {showArrow ? (
          <NativeWindLucideIcon
            className="text-text-secondary"
            icon={ChevronRight}
            size={18}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

export function DetailCard({
  icon,
  label,
  value,
  emphasized = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  emphasized?: boolean;
}) {
  return (
    <Card
      bg="card"
      border
      contentClassName="flex-row items-center px-space-12 py-space-12"
    >
      <View
        className={cn(
          'mr-space-12 size-11 items-center justify-center rounded-full border',
          emphasized
            ? 'border-brand-secondary bg-brand-secondary'
            : 'border-border bg-bg-page',
        )}
      >
        <NativeWindLucideIcon
          className={emphasized ? 'text-white' : 'text-text-primary'}
          icon={icon}
          size={18}
        />
      </View>
      <View className="min-w-0 flex-1">
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-secondary',
          })}
        >
          {label}
        </Text>
        <Text
          className={cn(
            'font-mulish-medium mt-0.5',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            }),
          )}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
    </Card>
  );
}

export function RegulatoryFooter() {
  return (
    <View className="w-full items-center gap-space-8 py-space-8">
      <Text className="text-center font-mulish-bold text-text-primary">
        Designed to help your savings grow regularly
      </Text>
      <View className="items-center gap-space-4">
        <Text className="text-center font-mulish text-sm text-text-secondary">
          AMFI registered Mutual Fund Distributor
        </Text>
        <Text className="text-center font-mulish text-sm text-text-secondary">
          Capline ventures private limited ARN: 330047
        </Text>
      </View>
      <View className="flex-row items-center gap-space-4">
        <NativeWindLucideIcon
          className="text-text-primary"
          icon={Globe}
          size={16}
        />
        <Text className="text-center font-mulish text-sm text-text-secondary">
          Certified to ISO/IEC 27001:2022
        </Text>
      </View>
      <View className="flex-row items-center gap-space-4">
        <Text className="font-mulish-medium text-sm text-text-primary">
          Made in India
        </Text>
        <NativeWindLucideIcon
          className="text-semantic-error"
          fill="currentColor"
          icon={Heart}
          size={16}
        />
      </View>
    </View>
  );
}
