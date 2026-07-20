import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { BlurView } from 'expo-blur';
import { Car, Frown, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

const CANCEL_ALERT = require('@/assets/images/home/fund/cancel-alert.png');

function Divider() {
  return (
    <View className="h-px w-full" style={{ backgroundColor: '#edefeb' }} />
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className="text-[14px]" style={{ color: '#5a5d58' }}>
        {label}
      </Text>
      {children}
    </View>
  );
}

export interface CancelPlanDrawerProps {
  visible: boolean;
  onClose: () => void;
  onGoHome: () => void;
  onContinueCancel: () => void;
  dailyAmount?: string;
  goal?: string;
  unitsValue?: string;
  nextDate?: string;
}

/** Cancel-plan confirmation drawer (`5723:21542`). Backdrop is non-dismissible. */
export function CancelPlanDrawer({
  visible,
  onClose,
  onGoHome,
  onContinueCancel,
  dailyAmount = '₹150',
  goal = 'Car',
  unitsValue = '₹452',
  nextDate = '2 Jun 2026',
}: CancelPlanDrawerProps) {
  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View className="flex-1 justify-end">
        {/* Blurred, non-dismissible backdrop — tapping it does nothing. */}
        <BlurView intensity={18} style={StyleSheet.absoluteFill} tint="dark" />
        <View className="bg-black/40" style={StyleSheet.absoluteFill} />

        <View className="mx-auto w-full max-w-[390px]">
          <View
            className="w-full rounded-t-[24px] bg-bg-card px-space-16 pb-space-32 pt-space-16"
            style={{ borderTopWidth: 2, borderTopColor: '#a3a3a3' }}
          >
            {/* Alert badge overlapping the top edge */}
            <Image
              className="absolute self-center"
              source={CANCEL_ALERT}
              style={{ top: -31, height: 62, width: 62 }}
            />

            {/* Close */}
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              className="absolute right-space-16 top-space-16 z-10 rounded-full bg-bg-icon-bg p-1"
              hitSlop={8}
              onPress={onClose}
            >
              <NativeWindLucideIcon
                className="text-text-secondary"
                icon={X}
                size={22}
              />
            </Pressable>

            <View className="mt-space-8 w-full gap-space-16">
              <Text
                className="text-center font-mulish-bold text-[32px] text-text-primary"
                style={{ lineHeight: 38 }}
              >
                Cancel this{' '}
                <Text className="italic" style={{ color: '#D92D20' }}>
                  plan?
                </Text>
              </Text>

              <Text
                className="text-center text-[14px]"
                style={{ color: '#5a5d58' }}
              >
                Your daily {dailyAmount} auto-payment stops permanently. Units
                you already own stay safe.
              </Text>

              <View className="w-full gap-space-8">
                <Text className="font-mulish-bold text-[14px] text-text-primary">
                  What gets cancelled
                </Text>
                <View
                  className="w-full gap-space-12 rounded-[16px] p-space-16"
                  style={{ backgroundColor: '#F9FAF7' }}
                >
                  <Row label="Daily amount">
                    <Text className="font-mulish-bold text-[14px] text-text-primary">
                      {dailyAmount}
                    </Text>
                  </Row>
                  <Divider />
                  <Row label="Investment goal">
                    <View
                      className="flex-row items-center gap-1 rounded-pill border bg-bg-card px-space-12 py-1"
                      style={{ borderColor: '#E2E5E0' }}
                    >
                      <NativeWindLucideIcon
                        className="text-text-primary"
                        icon={Car}
                        size={12}
                      />
                      <Text className="text-[12px] text-text-primary">
                        {goal}
                      </Text>
                    </View>
                  </Row>
                  <Divider />
                  <Row label="Your streak reset to">
                    <View className="flex-row items-center gap-1">
                      <NativeWindLucideIcon
                        className="text-semantic-error"
                        icon={Frown}
                        size={14}
                      />
                      <Text
                        className="font-mulish-bold"
                        style={{ color: '#D92D20' }}
                      >
                        Zero
                      </Text>
                    </View>
                  </Row>
                  <Divider />
                  <Row label={`Units you own (${unitsValue})`}>
                    <View
                      className="rounded-pill px-space-8 py-0.5"
                      style={{ backgroundColor: '#9FE870' }}
                    >
                      <Text
                        className="text-[10px]"
                        style={{ color: '#039855' }}
                      >
                        Safe & intact
                      </Text>
                    </View>
                  </Row>
                </View>
              </View>

              <Text
                className="text-center text-[14px]"
                style={{ color: '#5a5d58' }}
              >
                One final payment will still be deducted on {nextDate}
              </Text>

              <Pressable
                accessibilityRole="button"
                className="w-full items-center rounded-button px-space-24 py-space-16"
                onPress={onGoHome}
                style={{ backgroundColor: '#9FE870' }}
              >
                <Text
                  className={textStyleClassName(mobileTextStyles.button)}
                  style={{ color: '#0C1F00' }}
                >
                  Go to home
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                className="w-full items-center rounded-button border px-space-24 py-space-16"
                onPress={onContinueCancel}
                style={{ backgroundColor: '#FEE4E2', borderColor: '#D92D20' }}
              >
                <Text
                  className={textStyleClassName(mobileTextStyles.button)}
                  style={{ color: '#D92D20' }}
                >
                  Continue to cancel
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
