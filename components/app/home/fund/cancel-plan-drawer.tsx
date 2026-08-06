import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { PageHeading } from '@/components/ui-v2/page';
import { Car, Frown, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

const CANCEL_ALERT = require('@/assets/images/home/fund/cancel-alert.png');

function Divider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="w-full flex-row items-center justify-between">
      <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        <Numerals>{label}</Numerals>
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
    <Drawer
      backdropClassName="bg-black/40"
      blurIntensity={18}
      className="overflow-visible rounded-t-3xl bg-bg-card"
      closeOnBackdropPress={false}
      contentClassName="px-4 pb-2 pt-8"
      maxHeight="fit"
      open={visible}
      padding="custom"
      radius="custom"
      safeArea={false}
      showHandle={false}
      swipeToClose={false}
      variant="custom"
      onClose={onClose}
    >
      <Image
        className="absolute self-center rounded-full bg-bg-icon-bg "
        source={CANCEL_ALERT}
        style={{ top: -31, height: 62, width: 62 }}
      />

      {/* Close */}
      <Pressable
        accessibilityLabel="Close"
        accessibilityRole="button"
        className="absolute right-4 top-4 z-10 rounded-full bg-bg-icon-bg p-1"
        hitSlop={8}
        onPress={onClose}
      >
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={X}
          size={22}
        />
      </Pressable>

      <View className="mt-2 w-full gap-4">
        <PageHeading
          className="text-center"
          leadingText="Cancel this"
          highlightedText="plan?"
          highlightedTextClassName="text-semantic-error"
        />
        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Your daily <Text className="font-mulish">{dailyAmount}</Text>{' '}
          auto-payment stops permanently. Units you already own stay safe.
        </Text>

        <View className="w-full gap-2">
          <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
            What gets cancelled
          </Text>
          <View className="w-full gap-3 rounded-[16px] bg-bg-surface-alt p-4">
            <Row label="Daily amount">
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                {dailyAmount}
              </Text>
            </Row>
            <Divider />
            <Row label="Investment goal">
              <View className="flex-row items-center gap-1 rounded-pill border border-border-input bg-bg-card px-3 py-1">
                <NativeWindLucideIcon
                  className="text-text-primary"
                  icon={Car}
                  size={12}
                />
                <Text className="text-mobile-secondary-text leading-[150%] text-text-primary">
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
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-semantic-error">
                  Zero
                </Text>
              </View>
            </Row>
            <Divider />
            <Row label={`Units you own (${unitsValue})`}>
              <View className="rounded-pill bg-semantic-succ-bg px-2 py-0.5">
                <Text className="text-mobile-tertiary-text leading-[150%] text-semantic-success">
                  Safe &amp; intact
                </Text>
              </View>
            </Row>
          </View>
        </View>

        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          One final payment will still be deducted on{' '}
          <Text className="font-mulish">{nextDate}</Text>
        </Text>
        <Button
          className="border border-semantic-error bg-semantic-warn-bg"
          size="lg"
          textClassName="text-semantic-error"
          variant="custom"
          widthStyle="fill"
          onPress={onContinueCancel}
        >
          Continue to cancel
        </Button>
        <Button size="lg" widthStyle="fill" onPress={onGoHome}>
          Go to home
        </Button>
      </View>
    </Drawer>
  );
}
