import { CircleCheckBig } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

const titleClass = cn(
  textStyleClassName(mobileTextStyles.h1),
  'font-mulish-bold text-text-primary',
);

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

export function OtpSuccessView() {
  return (
    <Page
      className="mx-auto w-full max-w-[390px]"
      contentClassName="flex-grow items-center justify-center gap-space-24 px-space-16"
      scrollable={false}
    >
      <PageHeader logo />

      <View className="items-center gap-space-16">
        <View className="h-[72px] w-[72px] items-center justify-center rounded-full bg-semantic-succ-bg">
          <NativeWindLucideIcon
            className="text-semantic-success"
            icon={CircleCheckBig}
            size={40}
            strokeWidth={1.8}
          />
        </View>
        <View className="items-center gap-space-8">
          <Text className={titleClass}>You&apos;re in!</Text>
          <Text className={cn('text-center', bodyClass)}>
            Taking you to BlinkMoney...
          </Text>
        </View>
      </View>
    </Page>
  );
}
