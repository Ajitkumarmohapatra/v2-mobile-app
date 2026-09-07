import { Image } from '@/components/ui-v2/nativewind-image';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { PageHeading } from '@/components/ui-v2/page';
import { Landmark, ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { BankNote } from '../bank-progress';

const UPI_LOGOS = [
  { name: 'UPI', source: require('@/assets/images/bank/upi/UPI_logo.png') },
  { name: 'Paytm', source: require('@/assets/images/bank/upi/Paytm_Logo.png') },
  {
    name: 'Google Pay',
    source: require('@/assets/images/bank/upi/Google_Pay_Logo.png'),
  },
  { name: 'BHIM', source: require('@/assets/images/bank/upi/BHIM_logo.png') },
  {
    name: 'PhonePe',
    source: require('@/assets/images/bank/upi/PhonePe_Logo.png'),
  },
];

export function BankFetchIntro({ autopay }: { autopay: boolean }) {
  return (
    <View className="gap-5">
      <View className="gap-3">
        <PageHeading leadingText="Fetch your" highlightedText="bank account" />
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-primary">
          Use the bank account you want to invest from.
        </Text>
      </View>
      <View className="gap-4 rounded-xl border border-border-subtle bg-bg-card p-4">
        <View className="flex-row items-center gap-4">
          <View className="rounded-xl bg-bg-icon-bg p-3">
            <NativeWindLucideIcon
              icon={Landmark}
              size={28}
              className="text-text-primary"
            />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
              Pay ₹1 to link your bank
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              Amount will be refunded in 48 hrs
            </Text>
          </View>
        </View>
        {autopay ? (
          <>
            <View className="h-px bg-border-subtle" />
            <BankNote>
              We will use the same bank account to setup AutoPay for your
              investments.
            </BankNote>
          </>
        ) : null}
      </View>
      {autopay ? (
        <BankNote info>
          You’ll pay ₹1 twice during setup, once to link your bank and once for
          UPI AutoPay. Both are refunded.
        </BankNote>
      ) : null}
      <View className="gap-4 rounded-xl border border-border-subtle bg-bg-card p-4">
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          Supports UPI on popular apps
        </Text>
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          {UPI_LOGOS.map((logo) => (
            <Image
              key={logo.name}
              accessibilityLabel={logo.name}
              source={logo.source}
              contentFit="contain"
              className="h-6 min-w-10 flex-1"
            />
          ))}
        </View>
        <View className="h-px bg-border-subtle" />
        <View className="flex-row flex-wrap justify-center gap-2">
          {['AMFI Registered', 'ISO Certified'].map((label) => (
            <View
              key={label}
              className="flex-row items-center gap-1 rounded-pill border border-brand-secondary px-2 py-1"
            >
              <NativeWindLucideIcon
                icon={ShieldCheck}
                size={16}
                className="text-brand-secondary"
              />
              <Text className="font-mulish text-mobile-tertiary-text text-text-primary">
                {label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
