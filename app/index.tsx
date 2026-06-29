import { Checkbox } from '@/components/ui/Checkbox';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

export default function Index() {
  const [referral, setReferral] = useState(false);
  const [consent, setConsent] = useState(true);

  return (
    <ScrollView
      className="flex-1 bg-bg-page"
      contentContainerClassName="px-space-16 py-space-24 gap-space-24"
    >
      <Text
        className={textStyleClassName(mobileTextStyles.h2, {
          colorClass: 'text-text-heading',
        })}
      >
        Checkbox preview
      </Text>
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        BM Design — compare against Figma
      </Text>

      <View className="gap-space-16">
        <View className="flex-row items-center gap-space-8">
          <Checkbox checked={referral} onCheckedChange={setReferral} />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            Have a referral code? (tap to toggle)
          </Text>
        </View>

        <View className="flex-row items-start gap-space-8">
          <Checkbox checked={consent} onCheckedChange={setConsent} />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
            style={{ flex: 1 }}
          >
            Consent checked by default — tap to uncheck
          </Text>
        </View>

        <View className="flex-row items-center gap-space-8">
          <Checkbox checked={false} disabled />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-tertiary',
            })}
          >
            Disabled unchecked
          </Text>
        </View>

        <View className="flex-row items-center gap-space-8">
          <Checkbox checked disabled />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-tertiary',
            })}
          >
            Disabled checked
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
