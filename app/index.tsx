import { AppButton } from '@/components/ui/AppButton';
import { CarouselPagination } from '@/components/ui/CarouselPagination';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConsentText } from '@/components/ui/ConsentText';
import { FaqList } from '@/components/ui/FaqList';
import { FaqRow } from '@/components/ui/FaqRow';
import { FlowCalculatorCard } from '@/components/ui/FlowCalculatorCard';
import { IntentCard } from '@/components/ui/IntentCard';
import { InviteCard } from '@/components/ui/InviteCard';
import { MobileNumberInput } from '@/components/ui/MobileNumberInput';
import { OtpInput } from '@/components/ui/OtpInput';
import { PageHeader } from '@/components/ui/PageHeader';
import { PopupNotification } from '@/components/ui/PopupNotification';
import { RadioButton } from '@/components/ui/RadioButton';
import { ResendOtp } from '@/components/ui/ResendOtp';
import { Slider } from '@/components/ui/Slider';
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
  const [intent, setIntent] = useState<'save' | 'borrow'>('save');
  const [dailyAmount, setDailyAmount] = useState(100);
  const [portfolioAmount, setPortfolioAmount] = useState(500000);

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

  const saveInvested = useMemo(() => {
    const principal = dailyAmount * 365 * 5;
    if (principal >= 100000) return `₹${(principal / 100000).toFixed(1)}L`;
    return `₹${Math.round(principal / 1000)}K`;
  }, [dailyAmount]);

  const saveProjection = useMemo(() => {
    const base = 2.69;
    const factor = 0.5 + dailyAmount / 200;
    return `₹${(base * factor).toFixed(2)}L`;
  }, [dailyAmount]);

  const borrowProjection = useMemo(() => {
    const amount = portfolioAmount * 0.45;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)}L`;
    return `₹${Math.round(amount / 1000)}K`;
  }, [portfolioAmount]);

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

        <PreviewSection title="PageHeader">
          <PageHeader title="Your goal" onHelpPress={() => {}} />
          <PageHeader showBack title="Your goal" onBackPress={() => {}} onHelpPress={() => {}} />
        </PreviewSection>

        <PreviewSection title="RadioButton">
          <View className="flex-row gap-space-16">
            <RadioButton selected accent="save" />
            <RadioButton accent="save" />
            <RadioButton selected accent="borrow" />
            <RadioButton accent="borrow" />
          </View>
        </PreviewSection>

        <PreviewSection title="Slider" description="Drag to adjust — save & borrow variants">
          <Slider
            max={500}
            min={21}
            minLabel="₹21/day"
            maxLabel="₹500/day"
            step={1}
            value={dailyAmount}
            variant="save"
            onValueChange={setDailyAmount}
          />
          <Slider
            max={5000000}
            min={10000}
            minLabel="₹10K"
            maxLabel="₹50L"
            step={10000}
            value={portfolioAmount}
            variant="borrow"
            onValueChange={setPortfolioAmount}
          />
        </PreviewSection>

        <PreviewSection title="IntentCard" description="Tap to select Grow or Borrow">
          <Stepper currentStep={3} />
          <View className="flex-row gap-space-16">
            <IntentCard
              description="Daily savings in Stocks + FD + Gold, from ₹21/day"
              flow="save"
              selected={intent === 'save'}
              title="I want to start building wealth"
              onPress={() => setIntent('save')}
            />
            <IntentCard
              description="Quick cash without selling your mutual funds"
              flow="borrow"
              selected={intent === 'borrow'}
              title="I want cash against my funds"
              onPress={() => setIntent('borrow')}
            />
          </View>
        </PreviewSection>

        <PreviewSection title="FlowCalculatorCard" description="Collapsible — save & borrow variants">
          <FlowCalculatorCard
            description={`Invest ₹${dailyAmount} daily, you'd put in ${saveInvested}, the rest is potential growth.`}
            disclaimer="*Indicative, at a ~15% p.a. target. Mutual fund investments are subject to market risk, returns are not guaranteed."
            projectionAmount={saveProjection}
            projectionSuffix="in 5 years*"
            sliderMax={500}
            sliderMaxLabel="₹500/day"
            sliderMin={21}
            sliderMinLabel="₹21/day"
            sliderValue={dailyAmount}
            variant="save"
            onSliderValueChange={setDailyAmount}
          />
          <FlowCalculatorCard
            description={`On a ₹${(portfolioAmount / 100000).toFixed(2)}L portfolio · approx ₹${Math.round((portfolioAmount * 0.45 * 0.0999) / 12 / 1000)}K/month interest at 9.99% p.a.*`}
            disclaimer="Estimate based on ~45% of equity MF value. Final eligibility depends on fund type and lender approval."
            projectionAmount={borrowProjection}
            projectionSuffix="you could borrow against your mutual funds"
            sliderMax={5000000}
            sliderMaxLabel="₹50L"
            sliderMin={10000}
            sliderMinLabel="₹10K"
            sliderStep={10000}
            sliderValue={portfolioAmount}
            variant="borrow"
            onSliderValueChange={setPortfolioAmount}
          />
        </PreviewSection>

        <PreviewSection title="FaqRow & FaqList" description="Tap a row to expand the answer">
          <FaqRow
            answer="Yes. Your money is invested through SEBI-regulated mutual fund platforms with bank-grade security."
            question="Is my money safe?"
          />
          <FaqList
            items={[
              {
                question: 'Is my money safe?',
                answer:
                  'Yes. Your money is invested through SEBI-regulated mutual fund platforms with bank-grade security.',
              },
              {
                question: 'How does daily savings work?',
                answer:
                  'You pick a daily amount, and we auto-invest it into a diversified basket of stocks, FD, and gold.',
              },
              {
                question: 'Can I do both - grow & borrow?',
                answer:
                  'Yes. You can build wealth with daily savings and later borrow against your mutual funds without selling them.',
              },
            ]}
            onMorePress={() => {}}
          />
        </PreviewSection>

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

        <PreviewSection
          title="CarouselPagination"
          description="Intent-screen style — wide active pill (used below banners on Intent screen)"
        >
          <CarouselPagination activeIndex={1} count={3} />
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
