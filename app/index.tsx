import { AppButton } from '@/components/ui/button/button';
import { BankAccountCard } from '@/components/ui/card/bank-account-card';
import { BankCard } from '@/components/ui/card/bank-card';
import { BasketCard } from '@/app/wealth/sip/create/_components/basket-card';
import { BottomNavBar, type BottomNavItem } from '@/components/ui/nav/bottom-nav-bar';
import { Calendar } from '@/components/ui/calendar/calendar';
import { CalendarDrawer } from '@/components/ui/calendar/calendar-drawer';
import { Chip } from '@/components/ui/tag/chip';
import { EnterAmountCard } from '@/app/wealth/sip/create/_components/enter-amount-card';
import { DobInput } from '@/components/ui/input/dob-input';
import { DrawerSheet, HelpDrawer } from '@/components/ui/sheet/drawer-sheet';
import { HeroCard, StatCard, SummaryCard } from '@/components/ui/card/dashboard-cards';
import { GoalsPicker } from '@/components/ui/content/goals-picker';
import { OrderCard } from '@/components/ui/card/order-card';
import { ProfileListRow } from '@/components/ui/content/profile-list-row';
import { RiskBadge, RiskMeter } from '@/components/ui/content/risk-meter';
import { SplashScreen } from '@/components/ui/media/splash-screen';
import { StreakCard } from '@/components/ui/card/streak-card';
import { TopSelection } from '@/components/ui/selection/top-selection';
import { WelcomeVideo } from '@/components/ui/media/welcome-video';
import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { CarouselPagination } from '@/components/ui/content/carousel-pagination';
import { Checkbox } from '@/components/ui/input/checkbox';
import { ConsentText } from '@/components/ui/text/consent-text';
import { FaqList } from '@/components/ui/content/faq-list';
import { FaqRow } from '@/components/ui/content/faq-row';
import { FlowCalculatorCard } from '@/components/ui/card/flow-calculator-card';
import { IconButton } from '@/components/ui/button/icon-button';
import { InputField, InputFieldIcon } from '@/components/ui/input/input-field';
import { IntentCard } from '@/app/signup/intent/_components/intent-card';
import { InviteCard } from '@/app/signup/verify/mobile/_components/invite-card';
import { McqButton } from '@/components/ui/selection/mcq-button';
import { MobileNumberInput } from '@/components/ui/input/mobile-number-input';
import { NumberKeypad } from '@/components/ui/input/number-keypad';
import { OtpInput } from '@/components/ui/input/otp-input';
import { PageHeader } from '@/components/ui/page/page-header';
import { PopupNotification } from '@/components/ui/feedback/popup-notification';
import { RadioButton } from '@/components/ui/input/radio-button';
import { ResendOtp } from '@/components/ui/input/resend-otp';
import { SipFrequencyCard } from '@/components/ui/card/sip-frequency-card';
import { Slider } from '@/components/ui/input/slider';
import { PromoBannerCarousel } from '@/components/ui/content/promo-banner-carousel';
import { Stepper } from '@/components/ui/feedback/stepper';
import { Tag } from '@/components/ui/tag/tag';
import { TagPopular } from '@/components/ui/tag/tag-popular';
import { TextLink } from '@/components/ui/text/text-link';
import { Toast } from '@/components/ui/feedback/toast';
import { SocialProofRow } from '@/components/ui/trust/social-proof-row';
import { TrustFooter } from '@/components/ui/trust/trust-footer';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { router, type Href } from 'expo-router';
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
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [dailyAmount, setDailyAmount] = useState(100);
  const [portfolioAmount, setPortfolioAmount] = useState(500000);
  const [fullName, setFullName] = useState('Bikram Nath');
  const [pan, setPan] = useState('ABCD1234F');
  const [panTouched, setPanTouched] = useState(false);
  const [mcq, setMcq] = useState<'curated' | 'individual'>('curated');
  const [keypadValue, setKeypadValue] = useState('100');
  const [sipSelected, setSipSelected] = useState(false);
  const [sipExpanded, setSipExpanded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    new Date(),
  );
  const [dob, setDob] = useState({ day: '18', month: '01', year: '2004' });
  const [frequency, setFrequency] = useState<'daily' | 'monthly' | 'onetime'>(
    'monthly',
  );
  const [selectedGoal, setSelectedGoal] = useState('freedom');
  const [navItem, setNavItem] = useState<BottomNavItem>('grow');
  const [selectedBank, setSelectedBank] = useState('sbi');
  const [enterAmount, setEnterAmount] = useState(151);
  const [amountExpanded, setAmountExpanded] = useState(false);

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

  const panError = useMemo(() => {
    if (!panTouched) return undefined;
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.toUpperCase())) {
      return 'Enter a valid PAN number';
    }
    return undefined;
  }, [pan, panTouched]);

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
          <TextLink onPress={() => router.push('/signup')}>
            Open signup flow →
          </TextLink>
          <TextLink onPress={() => router.push('/signup/verify/email' as Href)}>
            Open email verify →
          </TextLink>
          <TextLink onPress={() => router.push('/signup/details' as Href)}>
            Open PAN details →
          </TextLink>
          <TextLink onPress={() => router.push('/wealth/sip/create')}>
            Open SIP create →
          </TextLink>
        </View>

        <PreviewSection title="PageHeader & Nav">
          <PageHeader title="Your goal" onHelpPress={() => {}} />
          <PageHeader
            showBack
            title="Your goal"
            onBackPress={() => {}}
            onHelpPress={() => {}}
          />
          <BmNavHeader onHelpPress={() => {}} />
          <BmNavHeader showBack onBackPress={() => {}} onHelpPress={() => {}} />
        </PreviewSection>

        <PreviewSection title="BmHeaderLogo & IconButton">
          <BmHeaderLogo />
          <BmHeaderLogo size="mark" />
          <View className="flex-row flex-wrap gap-space-8">
            <IconButton variant="back" onPress={() => {}} />
            <IconButton variant="help" onPress={() => {}} />
          </View>
        </PreviewSection>

        <PreviewSection
          title="InputField"
          description="PAN, name, email — 48px field"
        >
          <InputField
            hint="As it appears on your PAN card. Mention your middle-name if applies."
            label="Full name"
            required
            value={fullName}
            onChangeValue={setFullName}
          />
          <InputField
            autoCapitalize="characters"
            error={panError}
            hint="Example: ABCDE1234F"
            label="PAN"
            required
            value={pan}
            onBlur={() => setPanTouched(true)}
            onChangeValue={setPan}
          />
          <InputField
            editable={false}
            label="Email"
            value="user@example.com"
            onChangeValue={() => {}}
          />
          <InputField
            label="Search funds"
            leading={<InputFieldIcon name="search-outline" />}
            placeholder="Type to search"
            trailing={<InputFieldIcon name="close-circle-outline" />}
            value=""
            onChangeValue={() => {}}
          />
        </PreviewSection>

        <PreviewSection title="McqButton">
          <View className="flex-row flex-wrap gap-space-8">
            <McqButton
              selected={mcq === 'curated'}
              onPress={() => setMcq('curated')}
            >
              Curated baskets
            </McqButton>
            <McqButton
              selected={mcq === 'individual'}
              onPress={() => setMcq('individual')}
            >
              Individual funds
            </McqButton>
          </View>
          <View className="flex-row gap-space-8">
            <McqButton size="compact">₹51</McqButton>
            <McqButton selected size="compact">
              ₹151
            </McqButton>
            <McqButton size="compact">₹250</McqButton>
          </View>
        </PreviewSection>

        <PreviewSection
          title="EnterAmountCard (SIP page)"
          description="Figma 5126:29821 — collapsed & expanded"
        >
          <EnterAmountCard
            amount={enterAmount}
            expanded={amountExpanded}
            onAmountChange={setEnterAmount}
            onExpandedChange={setAmountExpanded}
          />
        </PreviewSection>

        <PreviewSection title="NumberKeypad">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-heading',
            })}
          >
            ₹{keypadValue || '0'}
          </Text>
          <NumberKeypad
            footer={<AppButton onPress={() => {}}>Continue</AppButton>}
            onBackspace={() => setKeypadValue((v) => v.slice(0, -1))}
            onKeyPress={(key) => {
              if (key === '.' && keypadValue.includes('.')) return;
              setKeypadValue((v) => `${v}${key}`);
            }}
          />
        </PreviewSection>

        <PreviewSection title="SipFrequencyCard">
          <SipFrequencyCard
            description="Short-term cash crunch or urgent expense"
            expanded={sipExpanded}
            selected={sipSelected}
            title="I need the money right now"
            onPress={() => setSipExpanded((open) => !open)}
            onSelectedChange={setSipSelected}
          >
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              Expanded frequency options go here.
            </Text>
          </SipFrequencyCard>
        </PreviewSection>

        <PreviewSection title="RadioButton">
          <View className="flex-row gap-space-16">
            <RadioButton selected accent="save" />
            <RadioButton accent="save" />
            <RadioButton selected accent="borrow" />
            <RadioButton accent="borrow" />
          </View>
        </PreviewSection>

        <PreviewSection
          title="Slider"
          description="Drag to adjust — save & borrow variants"
        >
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

        <PreviewSection
          title="IntentCard"
          description="Tap to select Grow or Borrow"
        >
          <Toast
            highlight="can do both"
            title="You "
            tone="inline"
            description=" on BlinkMoney. This just sets up your first experience."
          />
          <Stepper currentStep={3} />
          <View className="w-full max-w-[358px] gap-space-16 self-center">
            <IntentCard
              badges={['SEBI compliant', 'Zero Lock-IN']}
              description="Daily savings in Stocks + FD + Gold, from ₹21/day"
              detailLine="Daily **************  ay"
              flow="save"
              selected={intent === 'save'}
              showPopularTag
              title="I want to start building wealth"
              onCalculatorPress={() => setCalculatorOpen(true)}
              onPress={() => setIntent('save')}
            />
            <IntentCard
              badges={['RBI Compliant', '9.99%  p.a*']}
              description="Quick cash without selling your mutual funds"
              detailLine="Daily **************  ay"
              flow="borrow"
              selected={intent === 'borrow'}
              title="I want Loan against my funds"
              onPress={() => setIntent('borrow')}
            />
          </View>
          {calculatorOpen ? (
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
          ) : null}
        </PreviewSection>

        <PreviewSection
          title="FlowCalculatorCard"
          description="Collapsible — save & borrow variants"
        >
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

        <PreviewSection
          title="FaqRow & FaqList"
          description="Tap a row to expand the answer"
        >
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
          <SocialProofRow />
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
            variant="success"
          />
          <InviteCard
            code=""
            variant="empty"
            onChangeCode={() => {}}
            onApply={() => {}}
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
                setOtpError(
                  'Incorrect code: Double-check the SMS and re-enter.',
                );
              } else {
                setOtpError(undefined);
              }
            }}
            error={otpError}
          />
        </PreviewSection>

        <PreviewSection
          title="ResendOtp"
          description="Countdown then active link"
        >
          <ResendOtp
            secondsRemaining={resendSeconds}
            onResend={() => setResendSeconds(28)}
          />
          <ResendOtp secondsRemaining={0} onResend={() => {}} />
        </PreviewSection>

        <PreviewSection title="SocialProofRow & TrustFooter">
          <SocialProofRow />
          <TrustFooter />
        </PreviewSection>

        <PreviewSection title="Tag & TagPopular">
          <View className="flex-row flex-wrap items-end gap-space-8">
            <Tag
              icon={<Text className="text-brand-icons">✦</Text>}
              variant="compliance"
            >
              SEBI compliant
            </Tag>
            <Tag
              icon={<Text className="text-brand-icons">✦</Text>}
              variant="flow-save"
            >
              Zero Lock-IN
            </Tag>
            <Tag
              icon={<Text className="text-brand-icons">✦</Text>}
              variant="flow-borrow"
            >
              9.99% p.a*
            </Tag>
            <TagPopular />
            <TagPopular variant="compact" />
          </View>
        </PreviewSection>

        <PreviewSection
          title="PromoBannerCarousel"
          description="Swipe horizontally"
        >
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
          <Toast
            description="OTP sent successfully."
            title="Success"
            variant="success"
          />
          <Toast
            description="Something went wrong."
            title="Error"
            variant="error"
          />
        </PreviewSection>

        <PreviewSection title="PopupNotification">
          <AppButton onPress={() => setPopupOpen(true)} variant="secondary">
            Show popup
          </AppButton>
        </PreviewSection>

        <PreviewSection title="App Button">
          <AppButton showTrailingArrow size="large" onPress={() => {}}>
            Send OTP
          </AppButton>
          <AppButton disabled showTrailingArrow size="large">
            Send OTP
          </AppButton>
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

        <PreviewSection title="DrawerSheet & HelpDrawer">
          <AppButton onPress={() => setDrawerOpen(true)}>Open drawer</AppButton>
          <AppButton variant="secondary" onPress={() => setHelpOpen(true)}>
            Open help drawer
          </AppButton>
        </PreviewSection>

        <PreviewSection title="DobInput">
          <DobInput value={dob} onChangeValue={setDob} />
        </PreviewSection>

        <PreviewSection title="Chip">
          <View className="flex-row flex-wrap gap-space-8">
            <Chip selected>Freedom</Chip>
            <Chip>Startup</Chip>
            <Chip placeholder>Add goal</Chip>
          </View>
        </PreviewSection>

        <PreviewSection title="BankAccountCard & BankCard">
          <BankAccountCard
            accountHolderName="Surbhi Roy"
            bankLabel="State Bank of India- 4567"
            selected={selectedBank === 'sbi'}
            onPress={() => setSelectedBank('sbi')}
          />
          <BankAccountCard
            accountHolderName="Rishabh Roy"
            bankLabel="ICICI Bank- 1234"
            selected={selectedBank === 'icici'}
            onPress={() => setSelectedBank('icici')}
          />
          <BankCard
            hint="Select the same bank in the UPI app"
            title="Select a bank account"
          />
        </PreviewSection>

        <PreviewSection title="TopSelection & GoalsPicker">
          <TopSelection
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'onetime', label: 'One time' },
            ]}
            value={frequency}
            onValueChange={setFrequency}
          />
          <GoalsPicker
            goals={[
              { id: 'freedom', label: 'Freedom', icon: '✨' },
              { id: 'startup', label: 'Startup', icon: '🚀' },
              { id: 'travel', label: 'Travel', icon: '✈️' },
            ]}
            selectedId={selectedGoal}
            onSelect={setSelectedGoal}
          />
        </PreviewSection>

        <PreviewSection title="BasketCard">
          <BasketCard
            allocations={[
              { label: 'Stocks · 65%' },
              { label: 'FD · 15%' },
              { label: 'Gold · 10%' },
            ]}
            disclaimer="Asset allocation is indicative & may include other asset classes too"
            returns="~14-15%"
            showPopularTag
            title="InstaGrowth"
            onExplorePress={() => {}}
          />
          <BasketCard
            returns="~15%"
            subtitle="Large cap equity"
            title="InstaGrowth"
            variant="compact"
          />
          <BasketCard
            returns="15% p.a.*"
            title="InstaGrowth Fund Basket"
            variant="sip"
          />
        </PreviewSection>

        <PreviewSection title="RiskMeter & RiskBadge">
          <RiskMeter level="moderate" />
          <View className="flex-row gap-space-8">
            <RiskBadge level="low" />
            <RiskBadge level="moderate" />
            <RiskBadge level="high" />
          </View>
        </PreviewSection>

        <PreviewSection title="Calendar & CalendarDrawer">
          <Calendar value={selectedDate} onChange={setSelectedDate} />
          <AppButton variant="secondary" onPress={() => setCalendarOpen(true)}>
            Open calendar drawer
          </AppButton>
        </PreviewSection>

        <PreviewSection title="BottomNavBar">
          <BottomNavBar active={navItem} onChange={setNavItem} />
        </PreviewSection>

        <PreviewSection title="ProfileListRow">
          <ProfileListRow
            leading={<Text>👤</Text>}
            subtitle="Edit your profile details"
            title="Personal details"
          />
          <ProfileListRow destructive title="Log out" />
        </PreviewSection>

        <PreviewSection title="Splash & Welcome">
          <View className="h-48 overflow-hidden rounded-large-card">
            <SplashScreen />
          </View>
          <WelcomeVideo onCtaPress={() => {}} />
        </PreviewSection>

        <PreviewSection title="Dashboard cards">
          <HeroCard
            subtitle="+12.4% this year"
            title="Total portfolio value"
            value="₹2,45,000"
          />
          <View className="flex-row gap-space-8">
            <StatCard helper="+₹1,200" label="Today" value="₹245" />
            <StatCard label="SIP streak" value="24 days" />
          </View>
          <SummaryCard
            rows={[
              { label: 'Invested', value: '₹1,80,000' },
              { label: 'Returns', value: '₹65,000' },
            ]}
            title="Portfolio summary"
          />
          <StreakCard
            days={24}
            message="Keep it going — no missed SIPs this month."
          />
          <OrderCard
            amount="₹100"
            status="Completed"
            subtitle="InstaGrowth · Daily SIP"
            title="SIP debit"
          />
        </PreviewSection>
      </ScrollView>

      <DrawerSheet
        subtitle="Generic bottom sheet"
        title="Drawer title"
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          })}
        >
          Drawer body content goes here.
        </Text>
      </DrawerSheet>

      <HelpDrawer
        items={[
          {
            question: 'Can I pause or stop anytime?',
            answer:
              "Yes, there's Zero lock-in. Pause, stop, or withdraw whenever you want.",
          },
          {
            question: 'What if I miss a day?',
            answer:
              'No penalty. Your SIP simply skips that day and resumes the next.',
          },
        ]}
        visible={helpOpen}
        onClose={() => setHelpOpen(false)}
      />

      <CalendarDrawer
        value={selectedDate}
        visible={calendarOpen}
        onChange={setSelectedDate}
        onClose={() => setCalendarOpen(false)}
        onConfirm={() => setCalendarOpen(false)}
      />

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
