import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Placeholder — SIP creation flow not yet implemented.
 * Route exists so `/wealth/sip/create` resolves without a router warning.
 */
export default function CreateSipScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="mx-auto w-full max-w-[390px] flex-1 bg-bg-page"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <BmNavHeader onBackPress={() => router.back()} />

      <View className="flex-1 items-center justify-center px-space-16">
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          SIP creation is coming soon.
        </Text>
      </View>
    </View>
  );
}
