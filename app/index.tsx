import { AppButton } from '@/components/ui/AppButton';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConsentText } from '@/components/ui/ConsentText';
import { InviteCard } from '@/components/ui/InviteCard';
import { MobileNumberInput } from '@/components/ui/MobileNumberInput';
import { OtpInput } from '@/components/ui/OtpInput';
import { PopupNotification } from '@/components/ui/PopupNotification';
import { ResendOtp } from '@/components/ui/ResendOtp';
import { PromoBannerCarousel } from '@/components/ui/PromoBannerCarousel';
import { Stepper } from '@/components/ui/Stepper';
import { Tag } from '@/components/ui/Tag';
import { TextLink } from '@/components/ui/TextLink';
import { Toast } from '@/components/ui/Toast';
import { TrustStrip } from '@/components/ui/TrustStrip';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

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
  const { width } = useWindowDimensions();
  const contentWidth = width - 32;

  const [mobile, setMobile] = useState('');
  const [touched, setTouched] = useState(false);
  const [referral, setReferral] = useState(false);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [resendSeconds, setResendSeconds] = useState(28);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const error = useMemo(() => {
    if (!touched || mobile.length === 0) return undefined;
    if (!isValidIndianMobile(mobile)) {
      return 'Enter a valid 10-digit Indian mobile number';
    }
    return undefined;
  }, [mobile, touched]);

  return (
    <>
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

        <PreviewSection title="Stepper" description="Steps 1–4 of onboarding">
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

        <PreviewSection title="TextLink">
          <TextLink onPress={() => {}}>Terms &amp; Conditions</TextLink>
          <TextLink onPress={() => {}}>Privacy Policy</TextLink>
        </PreviewSection>

        <PreviewSection title="ConsentText">
          <ConsentText
            checked={consent}
            onCheckedChange={setConsent}
            onPrivacyPress={() => {}}
            onTermsPress={() => {}}
          />
        </PreviewSection>

        <PreviewSection title="InviteCard">
          <InviteCard
            code="ABC123"
            referredByName="Rishabh Roy"
            referredByInitial="R"
          />
        </PreviewSection>

        <PreviewSection
          title="OtpInput"
          description="6-digit OTP — tap cells to focus, paste supported"
        >
          <Stepper currentStep={2} />
          <OtpInput value={otp} onChangeValue={setOtp} />
          <OtpInput
            value="482910"
            onChangeValue={() => {}}
            error="Incorrect code: Double-check the SMS and re-enter."
          />
          <OtpInput
            value={otp}
            onChangeValue={(digits) => {
              setOtp(digits);
              if (digits.length === 6 && digits !== '482910') {
                setOtpError('Incorrect code: Double-check the SMS and re-enter.');
              } else {
                setOtpError(undefined);
              }
            }}
            error={otpError}
          />
        </PreviewSection>

        <PreviewSection title="ResendOtp" description="Countdown then active link">
          <ResendOtp
            secondsRemaining={resendSeconds}
            onResend={() => setResendSeconds(28)}
          />
          <ResendOtp secondsRemaining={0} onResend={() => {}} />
        </PreviewSection>

        <PreviewSection title="TrustStrip" description="Social proof + compliance">
          <TrustStrip />
        </PreviewSection>

        <PreviewSection title="Tag">
          <View className="flex-row flex-wrap gap-space-8">
            <Tag icon={<Text className="text-brand-icons">✦</Text>}>Most Popular</Tag>
            <Tag>SEBI compliant</Tag>
          </View>
        </PreviewSection>

        <PreviewSection title="PromoBannerCarousel" description="Swipe horizontally">
          <PromoBannerCarousel contentWidth={contentWidth} />
        </PreviewSection>

        <PreviewSection title="Toast">
          <Toast
            description="You've requested too many OTPs. Please wait 10 minutes before trying again."
            title="Too many attempts"
            variant="warning"
          />
          <Toast description="OTP sent successfully." title="Success" variant="success" />
          <Toast description="Something went wrong." title="Error" variant="error" />
        </PreviewSection>

        <PreviewSection title="PopupNotification">
          <AppButton onPress={() => setPopupOpen(true)} variant="secondary">
            Show popup
          </AppButton>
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

      <PopupNotification
        actionLabel="Try again"
        description="Our team's already on it. Please try again in a minute."
        title="Oops! That one's on us"
        visible={popupOpen}
        onAction={() => setPopupOpen(false)}
        onClose={() => setPopupOpen(false)}
      />
    </>
  );
}
