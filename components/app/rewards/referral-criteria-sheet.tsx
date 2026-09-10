import { DrawerSheet } from '@/components/app/_shared';
import { REFERRAL_REWARD_AMOUNT, REFERRAL_SUCCESS_STEPS } from '@/lib/rewards';
import { Text, View } from 'react-native';

export interface ReferralCriteriaSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Explains what has to happen before a referral pays out. */
export function ReferralCriteriaSheet({
  visible,
  onClose,
}: ReferralCriteriaSheetProps) {
  return (
    <DrawerSheet
      animationDuration="slow"
      subtitle={`What has to happen before your ₹${REFERRAL_REWARD_AMOUNT} is credited.`}
      title="Successful referrals"
      visible={visible}
      onClose={onClose}
    >
      <View className="w-full gap-4 pb-4">
        {REFERRAL_SUCCESS_STEPS.map((step, index) => (
          <View key={step.id} className="w-full flex-row items-start gap-3">
            <View className="size-6 shrink-0 items-center justify-center rounded-full bg-brand-secondary">
              <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-neutrals-white">
                {index + 1}
              </Text>
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                {step.title}
              </Text>
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                {step.description}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </DrawerSheet>
  );
}
