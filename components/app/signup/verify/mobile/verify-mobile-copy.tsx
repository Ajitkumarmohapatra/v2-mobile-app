import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { PageHeading } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';

const bodyClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

interface SplitHeadingProps {
  firstLine: string;
  accentLine: string;
  className?: string;
}

function SplitHeading({ firstLine, accentLine, className }: SplitHeadingProps) {
  return (
    <View className={cn('w-full', className)}>
      <PageHeading
        highlightedText={accentLine}
        leadingText={`${firstLine}\n`}
      />
    </View>
  );
}

export function EnterMobileHeading({ className }: { className?: string }) {
  return (
    <SplitHeading
      accentLine="mobile number"
      className={className}
      firstLine="Enter aadhaar-linked"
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
