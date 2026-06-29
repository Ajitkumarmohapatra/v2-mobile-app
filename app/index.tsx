import { AppButton } from '@/components/ui/AppButton';
import { Checkbox } from '@/components/ui/Checkbox';
import { MobileNumberInput } from '@/components/ui/MobileNumberInput';
import { Stepper } from '@/components/ui/Stepper';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';

function isValidIndianMobile(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits);
}

function PreviewSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-space-12">
      <View className="gap-space-4">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-heading',
          })}
        >
          {title}
        </Text>
        {description ? (
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {description}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export default function Index() {
  const [mobile, setMobile] = useState('');
  const [touched, setTouched] = useState(false);
  const [referral, setReferral] = useState(false);
  const [consent, setConsent] = useState(true);
  const [loading, setLoading] = useState(false);

  const error = useMemo(() => {
    if (!touched || mobile.length === 0) return undefined;
    if (!isValidIndianMobile(mobile)) {
      return 'Enter a valid 10-digit Indian mobile number';
    }
    return undefined;
  }, [mobile, touched]);

  return (
    <ScrollView
      className="flex-1 bg-bg-page"
      contentContainerClassName="px-space-16 py-space-24 gap-space-32"
    >
      <View className="gap-space-4">
        <Text
          className={textStyleClassName(mobileTextStyles.h2, {
            colorClass: 'text-text-heading',
          })}
        >
          BM Design preview
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          Component gallery — compare against Figma
        </Text>
      </View>

      <PreviewSection
        title="Stepper"
        description="Steps 1–4 of onboarding"
      >
        <View className="gap-space-8">
          {([1, 2, 3, 4] as const).map((step) => (
            <View key={step} className="gap-space-4">
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-tertiary',
                })}
              >
                Step {step}
              </Text>
              <Stepper currentStep={step} />
            </View>
          ))}
        </View>
      </PreviewSection>

      <PreviewSection
        title="Mobile Number"
        description="Interactive — type to see focus, filled, and error"
      >
        <Stepper currentStep={1} />
        <MobileNumberInput
          value={mobile}
          onChangeValue={setMobile}
          onBlur={() => setTouched(true)}
          error={error}
        />
        <MobileNumberInput
          editable={false}
          value="123456789"
          onChangeValue={() => {}}
          error="Enter a valid 10-digit Indian mobile number"
        />
      </PreviewSection>

      <PreviewSection title="App Button">
        <AppButton variant="primary" onPress={() => {}}>
          Send OTP
        </AppButton>
        <AppButton variant="secondary" onPress={() => {}}>
          These aren&apos;t my details
        </AppButton>
        <AppButton variant="ghost" onPress={() => {}}>
          Download App
        </AppButton>
        <AppButton disabled>Send OTP</AppButton>
        <AppButton
          loading={loading}
          variant="primary"
          onPress={() => {
            setLoading(true);
            setTimeout(() => setLoading(false), 1500);
          }}
        >
          Tap to test loading
        </AppButton>
      </PreviewSection>

      <PreviewSection title="Checkbox">
        <View className="flex-row items-center gap-space-8">
          <Checkbox checked={referral} onCheckedChange={setReferral} />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            Have a referral code?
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
            I agree to Terms &amp; Conditions and Privacy Policy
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
      </PreviewSection>
    </ScrollView>
  );
}
