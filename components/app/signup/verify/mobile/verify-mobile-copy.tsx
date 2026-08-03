import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { cn } from '@/lib/utils';

const headingClass = cn(
  'font-helvetica-medium text-mobile-heading-1 leading-[32px]',
  'font-helvetica-bold text-text-primary',
);

const accentHeadingClass = cn(headingClass, 'text-brand-secondary');

const bodyClass =
  'font-helvetica text-mobile-body-text leading-[125%] text-text-secondary';

interface SplitHeadingProps {
  firstLine: string;
  accentLine: string;
  className?: string;
}

function SplitHeading({ firstLine, accentLine, className }: SplitHeadingProps) {
  return (
    <View className={cn('w-full', className)}>
      <Text className={headingClass}>{firstLine}</Text>
      <Text className={accentHeadingClass}>{accentLine}</Text>
    </View>
  );
}

export function EnterMobileHeading({ className }: { className?: string }) {
  return (
    <SplitHeading
      accentLine="mobile number"
      className={className}
      firstLine="Enter aadhar-linked"
    />
  );
}

export function VerifyMobileHeading({ className }: { className?: string }) {
  return (
    <SplitHeading
      accentLine="mobile number"
      className={className}
      firstLine="Verify your"
    />
  );
}

export function ScreenBodyText({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <Text className={cn(bodyClass, className)}>{children}</Text>;
}
