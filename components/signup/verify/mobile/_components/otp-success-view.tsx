import { Image, Text, View } from 'react-native';

import { Page } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

const LOGO = require('@/assets/images/bm-logo-light.png');

const titleClass = cn(
  textStyleClassName(mobileTextStyles.h1),
  'font-mulish-bold text-brand-accent',
);

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-neutrals-white',
});

export function OtpSuccessView() {
  return (
    <Page
      className="bg-text-on-accent"
      contentClassName="items-center justify-center gap-space-48 px-space-16"
      scrollable={false}
    >
      <Image
        source={LOGO}
        resizeMode="contain"
        style={{ width: 200, height: 96 }}
      />

      <View className="items-center gap-space-8">
        <Text className={cn('text-center', titleClass)}>You&apos;re in!</Text>
        <Text className={cn('text-center', bodyClass)}>
          Taking you to BlinkMoney...
        </Text>
      </View>
    </Page>
  );
}
