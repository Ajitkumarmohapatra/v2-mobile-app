import { PanVerifiedBadge } from '@/app/signup/pan/_components/pan-verified-badge';
import { AppPage } from '@/components/ui/page/app-page';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

const REDIRECT_MS = 2500;

/** Cancellation request raised confirmation — auto-redirects home. */
export default function CancelSuccessScreen() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/home');
    }, REDIRECT_MS);

    return () => clearTimeout(timer);
  }, []);

  return (
    <AppPage className="bg-bg-page" pinFooter={false} scroll={false}>
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-24">
          <PanVerifiedBadge />

          <Text
            className="text-center"
            style={{
              fontFamily: fontFamilies.denton.medium,
              fontSize: 32,
              lineHeight: 38.4,
            }}
          >
            <Text className="text-text-primary">Request </Text>
            <Text className="text-brand-secondary">raised</Text>
          </Text>

          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
            style={{ textAlign: 'center' }}
          >
            Your cancellation request has been submitted. We'll process it and
            stop future debits shortly.
          </Text>
        </View>
      </View>
    </AppPage>
  );
}
