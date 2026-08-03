import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import {
  ChevronRight,
  Globe,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';

export function ProfileAvatar({ initials }: { initials: string }) {
  return (
    <View className="size-20 items-center justify-center overflow-hidden rounded-full bg-brand-accent">
      {initials ? (
        <Text
          accessibilityLabel={`Profile initials ${initials}`}
          className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-brand-secondary"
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
          'font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary',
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
          'font-mulish text-mobile-body-text leading-[150%] text-text-primary',
        )}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View className="ml-space-8 flex-row items-center gap-space-8">
        {rightContent}
        {value ? (
          <Text
            className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            <Numerals>{value}</Numerals>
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
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          {label}
        </Text>
        <Text
          className={cn(
            'font-mulish-medium mt-0.5',
            'text-mobile-body-text leading-[150%] text-text-primary',
          )}
          numberOfLines={1}
        >
          <Numerals className="font-mulish-medium">{value}</Numerals>
        </Text>
      </View>
    </Card>
  );
}

export function RegulatoryFooter() {
  return (
    <View className="w-full items-center gap-space-8 py-space-8">
      <Text className="font-mulish-bold text-center text-mobile-body-text leading-[150%] text-text-primary">
        Designed to help your savings grow regularly
      </Text>
      <View className="items-center gap-space-4">
        <Text className="font-mulish text-center text-mobile-secondary-text leading-[150%] text-text-secondary">
          AMFI registered Mutual Fund Distributor
        </Text>
        <Text className="font-mulish text-center text-mobile-secondary-text leading-[150%] text-text-secondary">
          Capline ventures private limited ARN:{' '}
          <Text className="font-mulish">330047</Text>
        </Text>
      </View>
      <View className="flex-row items-center gap-space-4">
        <NativeWindLucideIcon
          className="text-text-primary"
          icon={Globe}
          size={16}
        />
        <Text className="font-mulish text-center text-mobile-secondary-text leading-[150%] text-text-secondary">
          Certified to ISO/IEC <Text className="font-mulish">27001:2022</Text>
        </Text>
      </View>
      <View className="flex-row items-center gap-space-4">
        <Text className="font-mulish-medium text-mobile-secondary-text leading-[150%] text-text-primary">
          Made in India ❤️
        </Text>
      </View>
    </View>
  );
}
