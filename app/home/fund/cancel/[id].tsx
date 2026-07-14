import { ROUTES } from '@/lib/routes';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { AppButton } from '@/components/ui/button/button';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

function Divider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

function ConsequenceItem({
  title,
  subtitle,
  titleColor = '#D92D20',
}: {
  title: string;
  subtitle: string;
  titleColor?: string;
}) {
  return (
    <View className="w-full gap-0">
      <Text className="text-[14px]" style={{ color: titleColor }}>
        {title}
      </Text>
      <Text className="text-[12px] text-text-secondary">{subtitle}</Text>
    </View>
  );
}

/** Cancel confirmation screen (`5723:21896`). */
export default function CancelPlanScreen() {
  const { id, dailyAmount = '₹200', investedValue = '₹452', streakDays = '24' } =
    useLocalSearchParams<{
      id: string;
      dailyAmount?: string;
      investedValue?: string;
      streakDays?: string;
    }>();

  const [acknowledged, setAcknowledged] = useState(false);
  const numericDaily = dailyAmount.replace(/[^\d]/g, '') || '200';
  const projectedReturns = `~₹${(
    Number(numericDaily) * 365
  ).toLocaleString('en-IN')}`;

  return (
    <AppPage
      className="bg-bg-page"
      contentClassName="gap-space-24"
      footer={
        <View className="w-full gap-space-16">
          <CheckboxInput
            boxClassName="h-5 w-5 rounded-[4px]"
            checked={acknowledged}
            label={
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-primary',
                })}
              >
                I understand cancelling is permanent and all future debits will
                stop immediately after processing.
              </Text>
            }
            size="sm"
            onCheckedChange={setAcknowledged}
          />

          <View className="w-full gap-space-8">
            <AppButton size="large" onPress={() => router.back()}>
              Pause SIP
            </AppButton>

            <Pressable
              accessibilityRole="button"
              className="w-full items-center rounded-button border px-space-24 py-space-16"
              disabled={!acknowledged}
              onPress={() => {
                if (!acknowledged) return;
                router.replace(ROUTES.homeFundCancelSuccess);
              }}
              style={{
                backgroundColor: acknowledged ? '#FEE4E2' : '#F5F5F5',
                borderColor: acknowledged ? '#D92D20' : '#E2E5E0',
                opacity: acknowledged ? 1 : 0.6,
              }}
            >
              <Text
                className={textStyleClassName(mobileTextStyles.button)}
                style={{ color: acknowledged ? '#D92D20' : '#A3A3A3' }}
              >
                Raise a cancellation request
              </Text>
            </Pressable>
          </View>
        </View>
      }
      footerClassName="gap-space-16 px-space-16 pb-space-32 pt-space-16"
      header={
        <View className="w-full">
          <PageHeader
            showBack
            title="Cancel my plan"
            onBackPress={() => router.back()}
            onHelpPress={() => {}}
          />
          <View className="h-px w-full bg-border-subtle" />
        </View>
      }
      pinFooter
      scroll
    >
      <View className="w-full gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          This action is permanant
        </Text>

        <View className="w-full gap-space-8 rounded-small-card border border-border bg-bg-card p-space-16">
          <ConsequenceItem
            subtitle="Cannot be undone - new investments needed to restart"
            title={`Daily ${dailyAmount} payment stops forever`}
          />
          <Divider />
          <ConsequenceItem
            subtitle="Your consecutive investing badge is lost"
            title={`${streakDays}-day streak resets to zero`}
          />
          <Divider />
          <ConsequenceItem
            subtitle={`${dailyAmount}/day x 365 at historical avg. Not guaranteed.`}
            title={`You'll lose potential 12-month returns: ${projectedReturns}`}
          />
          <Divider />
          <ConsequenceItem
            subtitle="Units remain invested. Withdraw any time."
            title={`${investedValue} invested stays safe`}
            titleColor="#039855"
          />
        </View>
      </View>
    </AppPage>
  );
}
