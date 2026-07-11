import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  CircleHelp,
  Clock,
  Download,
  Heart,
  Plus,
  Settings,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { Badge } from '@/components/ui-v2/badge';
import { Button, ButtonSkeleton } from '@/components/ui-v2/button';
import { Card, CardSkeleton } from '@/components/ui-v2/card';
import {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui-v2/carousel';
import { DateInput } from '@/components/ui-v2/date-input';
import { Dialog } from '@/components/ui-v2/dialog';
import { Drawer } from '@/components/ui-v2/drawer';
import {
  CheckboxGroup,
  CheckboxInput,
} from '@/components/ui-v2/input/checkbox-input';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { SelectInput } from '@/components/ui-v2/input/select-input';
import { SliderInput } from '@/components/ui-v2/input/slider-input';
import { SwitchInput } from '@/components/ui-v2/input/switch-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { RadioGroup, RadioGroupItem } from '@/components/ui-v2/radio-group';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

function CardLabel({ children }: { children: ReactNode }) {
  return (
    <Text
      className={textStyleClassName(mobileTextStyles.body, {
        colorClass: 'text-text-primary',
      })}
    >
      {children}
    </Text>
  );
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

const VARIANTS = [
  'default',
  'destructive',
  'outline',
  'secondary',
  'ghost',
  'link',
] as const;

const TEXT_SIZES = ['xs', 'sm', 'md', 'lg'] as const;
const ICON_SIZES = ['icon-xs', 'icon-sm', 'icon-md', 'icon-lg'] as const;
const RADIO_VARIANTS = [
  'default',
  'card',
  'outline',
  'ghost',
  'button',
] as const;
const RADIO_POSITIONS = [
  'left-center',
  'right-center',
  'left-top',
  'right-top',
  'left-bottom',
  'right-bottom',
] as const;

export default function Index() {
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState<null | 'center' | 'scroll'>(null);
  const [drawer, setDrawer] = useState<null | 'basic' | 'scroll'>(null);
  const [switchValue, setSwitchValue] = useState(true);
  const [sliderValue, setSliderValue] = useState(40);
  const [nameValue, setNameValue] = useState('Bikram Nath');
  const [phoneValue, setPhoneValue] = useState('');
  const [panValue, setPanValue] = useState('');
  const [emailValue, setEmailValue] = useState('');
  const [otpValue, setOtpValue] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [goalValues, setGoalValues] = useState(['grow']);
  const [selectValue, setSelectValue] = useState('monthly');
  const [dateValue, setDateValue] = useState<Date | null>(null);
  const [radioValue, setRadioValue] = useState('card');

  return (
    <Page contentClassName="px-space-16 py-space-24 gap-space-32">
      <PageHeader
        pageName="Components"
        leftContent={
          <Button
            accessibilityLabel="Go back"
            icon={ArrowLeft}
            size="icon-sm"
            variant="ghost"
            onPress={() => {
              if (router.canGoBack()) router.back();
            }}
          />
        }
        rightContent={
          <Button icon={CircleHelp} size="icon-sm" variant="ghost" />
        }
      />
      <View className="gap-space-4">
        <Text
          className={textStyleClassName(mobileTextStyles.h2, {
            colorClass: 'text-text-heading',
          })}
        >
          Button — ui-v2
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          Every variant, size, status, icon and layout permutation
        </Text>
      </View>

      <PreviewSection
        title="Variants"
        description="default · destructive · outline · secondary · ghost · link"
      >
        <View className="gap-space-12">
          {VARIANTS.map((variant) => (
            <Button key={variant} variant={variant} onPress={() => {}}>
              {variant}
            </Button>
          ))}
        </View>
      </PreviewSection>

      <PreviewSection
        title="Text sizes"
        description="xs · sm · md (default) · lg"
      >
        <View className="flex flex-row flex-wrap items-center gap-space-8">
          {TEXT_SIZES.map((size) => (
            <Button key={size} size={size} onPress={() => {}}>
              {size}
            </Button>
          ))}
        </View>
      </PreviewSection>

      <PreviewSection
        title="Icon-only sizes"
        description="icon-xs · icon-sm · icon-md · icon-lg (square padding, no label)"
      >
        <View className="flex flex-row flex-wrap items-center gap-space-8">
          {ICON_SIZES.map((size) => (
            <Button key={size} icon={Settings} size={size} onPress={() => {}} />
          ))}
        </View>
      </PreviewSection>

      <PreviewSection
        title="Icon + position"
        description="Right (default) and left. Icon inherits the variant text colour."
      >
        <Button icon={ArrowRight} onPress={() => {}}>
          Continue
        </Button>
        <Button icon={Download} iconPosition="left" onPress={() => {}}>
          Download
        </Button>
        <Button
          icon={Heart}
          iconPosition="left"
          variant="outline"
          onPress={() => {}}
        >
          Wishlist
        </Button>
        <Button icon={Plus} variant="secondary" onPress={() => {}}>
          Add money
        </Button>
      </PreviewSection>

      <PreviewSection
        title="Status — loading & disabled"
        description="Loading strips icons, adds spinning LoaderCircle right. Disabled dims + strips icons."
      >
        <Button
          icon={ArrowRight}
          status={loading ? 'loading' : 'default'}
          onPress={() => {
            setLoading(true);
            setTimeout(() => setLoading(false), 2000);
          }}
        >
          Tap to test loading
        </Button>
        <Button status="loading">Loading…</Button>
        <Button icon={ArrowRight} status="disabled">
          Disabled
        </Button>
        <Button status="disabled" variant="destructive">
          Disabled destructive
        </Button>
      </PreviewSection>

      <PreviewSection
        title="Width style"
        description="fill (w-full) · fit (hug) · token width through className"
      >
        <Button widthStyle="fill" onPress={() => {}}>
          Fill
        </Button>
        <View className="flex flex-row gap-space-8">
          <Button widthStyle="fit" onPress={() => {}}>
            Fit
          </Button>
          <Button className="w-space-96" onPress={() => {}}>
            Token width
          </Button>
        </View>
      </PreviewSection>

      <PreviewSection
        title="Token height + gap"
        description="Height and icon gap come from theme spacing classes."
      >
        <Button
          className="h-space-64 gap-space-16"
          icon={ArrowRight}
          widthStyle="fill"
          onPress={() => {}}
        >
          Tall button, wide gap
        </Button>
      </PreviewSection>

      <PreviewSection
        title="Justify & align"
        description="Content position inside a filled button."
      >
        <Button justify="start" widthStyle="fill" onPress={() => {}}>
          Justify start
        </Button>
        <Button justify="center" widthStyle="fill" onPress={() => {}}>
          Justify center
        </Button>
        <Button justify="end" widthStyle="fill" onPress={() => {}}>
          Justify end
        </Button>
      </PreviewSection>

      <PreviewSection
        title="Custom variant"
        description="variant='custom' + className drives everything; className always wins conflicts."
      >
        <Button
          className="bg-flow-save-teal"
          icon={ArrowRight}
          textClassName="text-neutrals-white"
          iconClassName="text-neutrals-white"
          variant="custom"
          widthStyle="fill"
          onPress={() => {}}
        >
          Fully custom
        </Button>
        <Button
          className="rounded-pill border border-border-accent bg-brand-tint-light"
          size="lg"
          textClassName="text-text-highlighted-text"
          variant="custom"
          widthStyle="fill"
          onPress={() => {}}
        >
          Pill + tint
        </Button>
      </PreviewSection>

      <PreviewSection
        title="ButtonSkeleton"
        description="Token-class loading placeholder — fill and fixed token widths"
      >
        <ButtonSkeleton widthStyle="fill" />
        <View className="flex flex-row gap-space-8">
          <ButtonSkeleton className="w-space-64" />
          <ButtonSkeleton className="w-space-96" />
        </View>
      </PreviewSection>

      <PreviewSection
        title="Card — background"
        description="none · theme token (bg-card) · shorthand token (chip) · hex"
      >
        <Card border contentClassName="p-space-16">
          <CardLabel>bg=&quot;none&quot; + border</CardLabel>
        </Card>
        <Card bg="bg-card" contentClassName="p-space-16">
          <CardLabel>bg=&quot;card&quot; → bg-card</CardLabel>
        </Card>
        <Card bg="bg-chip" contentClassName="p-space-16">
          <CardLabel>bg=&quot;bg-chip&quot; (full class)</CardLabel>
        </Card>
        <Card bg="#26AE95" contentClassName="p-space-16">
          <Text className="text-neutrals-white">
            bg=&quot;#26AE95&quot; (hex)
          </Text>
        </Card>
      </PreviewSection>

      <PreviewSection
        title="Card — orientation & content"
        description="vertical (default) vs horizontal content box"
      >
        <Card bg="bg-card" contentClassName="gap-space-8 p-space-16">
          <CardLabel>Vertical — line one</CardLabel>
          <CardLabel>Vertical — line two</CardLabel>
        </Card>
        <Card
          bg="bg-card"
          contentClassName="gap-space-12 p-space-16"
          orientation="horizontal"
        >
          <Button icon={Heart} size="icon-sm" variant="secondary" />
          <CardLabel>Horizontal — icon + text</CardLabel>
        </Card>
      </PreviewSection>

      <PreviewSection
        title="Card — justify & align"
        description="height fixed 8rem via className so alignment has room"
      >
        <Card
          align="center"
          bg="bg-card"
          className="h-[8rem]"
          contentClassName="p-space-16"
          height="fixed"
          justify="center"
        >
          <CardLabel>Centered both axes</CardLabel>
        </Card>
        <Card
          align="end"
          bg="bg-card"
          className="h-[8rem]"
          contentClassName="p-space-16"
          height="fixed"
          justify="end"
        >
          <CardLabel>Bottom-right</CardLabel>
        </Card>
      </PreviewSection>

      <PreviewSection
        title="Card — width & pressable"
        description="fit hugs content; onPress makes the whole card tappable"
      >
        <Card bg="bg-card" contentClassName="p-space-16" width="fit">
          <CardLabel>width=&quot;fit&quot; hugs me</CardLabel>
        </Card>
        <Card
          bg="brand-accent"
          border
          borderClassName="border-border-accent"
          contentClassName="gap-space-4 p-space-16"
          onPress={() => {}}
        >
          <CardLabel>Pressable card — tap me</CardLabel>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            accent border via borderClassName
          </Text>
        </Card>
      </PreviewSection>

      <PreviewSection
        title="CardSkeleton"
        description="moti/skeleton loading placeholder — fill + fixed"
      >
        <CardSkeleton width="fill" />
        <View className="flex flex-row gap-space-8">
          <CardSkeleton height={4} width="fixed" widthRem={9} />
          <CardSkeleton height={4} width="fixed" widthRem={9} />
        </View>
      </PreviewSection>

      <PreviewSection
        title="Carousel"
        description="Seamless infinite loop + autoplay (reanimated engine). Swipe, dots, prev/next."
      >
        <Carousel autoPlay loop autoPlayInterval={2500} height={160}>
          <CarouselContent>
            {[
              { n: 1, bg: 'bg-brand-tint-light' },
              { n: 2, bg: 'bg-flow-save-tint' },
              { n: 3, bg: 'bg-flow-borrow-tint' },
              { n: 4, bg: 'bg-bg-elevated' },
            ].map((slide) => (
              <CarouselItem key={slide.n}>
                <Card
                  align="center"
                  bg={slide.bg}
                  contentClassName="p-space-16"
                  height="fill"
                  justify="center"
                >
                  <Text
                    className={textStyleClassName(mobileTextStyles.h2, {
                      colorClass: 'text-text-heading',
                    })}
                  >
                    Slide {slide.n}
                  </Text>
                </Card>
              </CarouselItem>
            ))}
          </CarouselContent>
          <View className="flex flex-row items-center justify-between pt-space-12">
            <CarouselPrevious />
            <CarouselDots className="w-fit" />
            <CarouselNext />
          </View>
        </Carousel>
      </PreviewSection>

      <PreviewSection
        title="Badge"
        description="Variants, dot, icon, loading, pressable — all className-driven."
      >
        <View className="flex flex-row flex-wrap items-center gap-space-8">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="destructive">Failed</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="ghost">Ghost</Badge>
        </View>
        <View className="flex flex-row flex-wrap items-center gap-space-8">
          <Badge dot variant="success">
            Active
          </Badge>
          <Badge dot variant="warning">
            Pending
          </Badge>
          <Badge dot variant="info">
            Live
          </Badge>
        </View>
        <View className="flex flex-row flex-wrap items-center gap-space-8">
          <Badge
            icon={
              <NativeWindLucideIcon
                className="text-semantic-success"
                icon={CircleCheck}
                size={14}
              />
            }
            variant="success"
          >
            Verified
          </Badge>
          <Badge
            icon={
              <NativeWindLucideIcon
                className="text-semantic-info"
                icon={Clock}
                size={14}
              />
            }
            iconPosition="right"
            variant="info"
          >
            Processing
          </Badge>
          <Badge loading variant="secondary">
            Syncing
          </Badge>
        </View>
        <View className="flex flex-row flex-wrap items-center gap-space-8">
          <Badge
            accessibilityLabel="View details"
            variant="link"
            onPress={() => {}}
          >
            View details
          </Badge>
          <Badge disabled variant="destructive">
            Disabled
          </Badge>
          <Badge
            className="border-brand-tint-border bg-brand-tint-light"
            textClassName="text-brand-secondary"
            variant="custom"
          >
            Custom
          </Badge>
        </View>
      </PreviewSection>

      <PreviewSection
        title="Accordion — single (bordered)"
        description="One open at a time, height-fade animation, chevron rotates."
      >
        <Accordion defaultValue={['a1']} variant="bordered">
          <AccordionItem value="a1">
            <AccordionTrigger>What are your shipping options?</AccordionTrigger>
            <AccordionContent>
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Standard, express, and overnight shipping.
              </Text>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="a2">
            <AccordionTrigger>What is your return policy?</AccordionTrigger>
            <AccordionContent>
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Return eligible items within the allowed window.
              </Text>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem disabled value="a3">
            <AccordionTrigger>Disabled item</AccordionTrigger>
            <AccordionContent>
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Not reachable.
              </Text>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </PreviewSection>

      <PreviewSection
        title="Accordion — multiple (card)"
        description="Several panels open at once, card variant."
      >
        <Accordion multiple defaultValue={['n', 'b']} variant="card">
          <AccordionItem value="n">
            <AccordionTrigger>Notification settings</AccordionTrigger>
            <AccordionContent>
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Manage how you receive updates.
              </Text>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger>Billing</AccordionTrigger>
            <AccordionContent>
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Manage invoices and subscriptions.
              </Text>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </PreviewSection>

      <PreviewSection
        title="TextInput"
        description="text · phone · PAN · email · prefix/suffix slots"
      >
        <View className="gap-space-16">
          <TextInput
            helperText="As it appears on your PAN card."
            label="Full name"
            placeholder="Enter full name"
            value={nameValue}
            onChangeText={setNameValue}
          />
          <TextInput
            label="Mobile number"
            placeholder="98765 43210"
            prefix={<Text className="text-text-primary">+91</Text>}
            value={phoneValue}
            variant="phone"
            onChangeText={setPhoneValue}
          />
          <TextInput
            required
            error={
              panValue.length > 0 && panValue.length < 10
                ? 'PAN must be 10 characters'
                : undefined
            }
            label="PAN"
            placeholder="ABCDE1234F"
            value={panValue}
            variant="pan"
            onChangeText={setPanValue}
          />
          <TextInput
            label="Email"
            placeholder="you@example.com"
            suffix={<Text className="text-text-secondary">optional</Text>}
            value={emailValue}
            variant="email"
            onChangeText={setEmailValue}
          />
          <TextInput disabled label="Disabled" value="Locked value" />
        </View>
      </PreviewSection>

      <PreviewSection
        title="OTPInput"
        description="controlled · error · secure · disabled"
      >
        <View className="gap-space-16">
          <OTPInput
            helperText="Enter the 6-digit code sent to your mobile."
            label="Verification code"
            value={otpValue}
            onChange={setOtpValue}
          />
          <OTPInput
            defaultValue="12"
            error="Invalid OTP. Please try again."
            label="Error state"
          />
          <OTPInput
            defaultValue="4321"
            label="Secure PIN"
            length={4}
            secureTextEntry
          />
          <OTPInput disabled label="Disabled" value="123456" />
        </View>
      </PreviewSection>

      <PreviewSection
        title="CheckboxInput"
        description="single checkbox · group · error · disabled"
      >
        <View className="gap-space-16">
          <CheckboxInput
            checked={consentChecked}
            description="Required before continuing."
            label="I accept the terms"
            required
            onCheckedChange={setConsentChecked}
          />
          <CheckboxInput defaultChecked label="Marketing updates" size="sm" />
          <CheckboxInput
            error="This consent is required."
            label="Invalid state"
          />
          <CheckboxInput disabled label="Disabled option" />
          <CheckboxGroup
            helperText="Select all that apply."
            label="Goals"
            options={[
              { value: 'grow', label: 'Grow wealth' },
              { value: 'borrow', label: 'Borrow against mutual funds' },
              {
                value: 'learn',
                label: 'Learn investing',
                description: 'Get education and nudges.',
              },
            ]}
            value={goalValues}
            onValueChange={setGoalValues}
          />
        </View>
      </PreviewSection>

      <PreviewSection
        title="SelectInput"
        description="inline dropdown · controlled · error · long list"
      >
        <View className="gap-space-16">
          <SelectInput
            label="SIP frequency"
            options={[
              { value: 'daily', label: 'Daily' },
              {
                value: 'monthly',
                label: 'Monthly',
                description: 'Recommended for most investors.',
              },
              { value: 'weekly', label: 'Weekly' },
            ]}
            value={selectValue}
            onValueChange={setSelectValue}
          />
          <SelectInput
            error="Please select a bank account."
            label="Bank account"
            options={[
              { value: 'sbi', label: 'State Bank of India - 4567' },
              { value: 'icici', label: 'ICICI Bank - 1234' },
            ]}
            placeholder="Select bank"
            required
          />
          <SelectInput
            helperText="Dropdown scrolls when the list is long."
            label="Investment horizon"
            options={[
              { value: '1y', label: '1 year' },
              { value: '2y', label: '2 years' },
              { value: '3y', label: '3 years' },
              { value: '5y', label: '5 years' },
              { value: '10y', label: '10 years' },
              { value: '15y', label: '15 years' },
              { value: '20y', label: '20 years' },
            ]}
            placeholder="Choose horizon"
          />
          <SelectInput
            disabled
            label="Disabled"
            options={[{ value: 'locked', label: 'Locked option' }]}
            value="locked"
          />
        </View>
      </PreviewSection>

      <PreviewSection
        title="SwitchInput"
        description="Simple true/false switch"
      >
        <View className="gap-space-12">
          <SwitchInput label="Off" />
          <SwitchInput defaultChecked label="On" />
        </View>
      </PreviewSection>

      <PreviewSection
        title="SwitchInput — states & layout"
        description="controlled, loading, disabled, readOnly, label positions"
      >
        <View className="gap-space-12">
          <SwitchInput
            checked={switchValue}
            description="Controlled with onCheckedChange"
            label="Auto-invest"
            onCheckedChange={setSwitchValue}
          />
          <SwitchInput loading label="Syncing preferences" />
          <SwitchInput disabled label="Disabled setting" />
          <SwitchInput defaultChecked label="Read-only setting" readOnly />
          <SwitchInput
            defaultChecked
            label="Label on left"
            labelPosition="left"
          />
          <SwitchInput
            defaultChecked
            description="Description and error text"
            error="Required for this demo"
            label="Invalid setting"
            required
            showRequiredIndicator
          />
        </View>
      </PreviewSection>

      <PreviewSection
        title="SliderInput"
        description="min · max · step · fit/fill/fixed widths"
      >
        <View className="gap-space-16">
          <SliderInput
            label="Monthly SIP"
            max={100}
            min={0}
            minLabel="0"
            step={10}
            value={sliderValue}
            onValueChange={setSliderValue}
          />
          <SliderInput
            defaultValue={5000}
            fixedWidth="space-96"
            formatValue={(value) => `₹${value}`}
            label="Amount"
            max={10000}
            min={1000}
            minLabel="₹1k"
            maxLabel="₹10k"
            step={500}
            widthStyle="fixed"
          />
          <SliderInput
            defaultValue={3}
            label="Risk"
            max={5}
            min={1}
            step={1}
            widthStyle="fit"
          />
        </View>
      </PreviewSection>

      <PreviewSection
        title="DateInput"
        description="DD · MM · YYYY · calendar dropdown"
      >
        <View className="gap-space-16">
          <DateInput
            maxDate="2026-12-31"
            minDate="2026-01-01"
            value={dateValue}
            onChange={(date) => setDateValue(date)}
          />
          <DateInput
            defaultValue="2026-07-11"
            maxDate="2026-07-31"
            minDate="2026-07-01"
          />
          <DateInput error="Please select a valid date" />
        </View>
      </PreviewSection>

      <PreviewSection
        title="RadioGroup — variants"
        description="default · card · outline · ghost · button"
      >
        <View className="gap-space-16">
          {RADIO_VARIANTS.map((variant) => (
            <RadioGroup
              key={variant}
              defaultValue={`${variant}-one`}
              radioPosition="right-center"
              variant={variant}
            >
              <RadioGroupItem value={`${variant}-one`}>
                {variant} selected
              </RadioGroupItem>
              <RadioGroupItem value={`${variant}-two`}>
                {variant} option
              </RadioGroupItem>
            </RadioGroup>
          ))}
        </View>
      </PreviewSection>

      <PreviewSection
        title="RadioGroup — positions & custom content"
        description="Every radio control position plus card content and custom indicator"
      >
        <RadioGroup
          value={radioValue}
          indicator="check"
          onValueChange={setRadioValue}
          variant="card"
        >
          <RadioGroupItem radioPosition="right-center" value="card">
            <View className="flex flex-col gap-space-4">
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-primary',
                })}
              >
                Growth plan
              </Text>
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Card-style item with custom children.
              </Text>
            </View>
          </RadioGroupItem>
          <RadioGroupItem
            radioPosition="right-top"
            selectedIcon={
              <NativeWindLucideIcon
                className="text-semantic-success"
                icon={CircleCheck}
              />
            }
            value="custom"
          >
            <View className="flex flex-col gap-space-4">
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-primary',
                })}
              >
                Custom indicator
              </Text>
              <Text
                className={textStyleClassName(mobileTextStyles.secondary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Item-level selectedIcon override.
              </Text>
            </View>
          </RadioGroupItem>
        </RadioGroup>

        <View className="gap-space-8">
          {RADIO_POSITIONS.map((position) => (
            <RadioGroup
              key={position}
              defaultValue={position}
              radioPosition={position}
              size="sm"
              variant="outline"
            >
              <RadioGroupItem value={position}>{position}</RadioGroupItem>
            </RadioGroup>
          ))}
        </View>

        <RadioGroup
          defaultValue="required"
          invalid
          required
          selectedIcon={
            <NativeWindLucideIcon
              className="text-semantic-error"
              icon={CircleCheck}
            />
          }
          variant="card"
        >
          <RadioGroupItem value="required">
            Required invalid item
          </RadioGroupItem>
          <RadioGroupItem disabled value="disabled">
            Disabled item
          </RadioGroupItem>
        </RadioGroup>
      </PreviewSection>

      <PreviewSection
        title="Dialog"
        description="Modal shell — backdrop blur, reanimated in/out, controlled by open."
      >
        <Button variant="secondary" onPress={() => setDialog('center')}>
          Open center (scale)
        </Button>
        <Button variant="secondary" onPress={() => setDialog('scroll')}>
          Open scrollable
        </Button>
      </PreviewSection>

      <Dialog
        open={dialog === 'center'}
        position="center"
        onClose={() => setDialog(null)}
      >
        <Card className="flex flex-col gap-space-12 rounded-2xl">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-heading',
            })}
          >
            Centered dialog
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            Renders children only. Tap the backdrop or the button to close.
          </Text>
          <Button widthStyle="fill" onPress={() => setDialog(null)}>
            Got it
          </Button>
        </Card>
      </Dialog>

      <Dialog
        maxHeight="screen-sm"
        open={dialog === 'scroll'}
        scrollable
        onClose={() => setDialog(null)}
      >
        <View className="flex flex-col gap-space-12">
          {Array.from({ length: 12 }).map((_, i) => (
            <Text
              key={i}
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
            >
              Long content row {i + 1} — scrolls inside the fixed max-height.
            </Text>
          ))}
          <Button widthStyle="fill" onPress={() => setDialog(null)}>
            Close
          </Button>
        </View>
      </Dialog>

      <PreviewSection
        title="Drawer"
        description="Bottom sheet — drag the handle down to dismiss, or tap the backdrop."
      >
        <Button variant="secondary" onPress={() => setDrawer('basic')}>
          Open drawer
        </Button>
        <Button variant="secondary" onPress={() => setDrawer('scroll')}>
          Open scrollable drawer
        </Button>
      </PreviewSection>

      <Drawer open={drawer === 'basic'} onClose={() => setDrawer(null)}>
        <View className="flex flex-col gap-space-12">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-heading',
            })}
          >
            Bottom drawer
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            Fit height with a max-height cap. Grab the handle and drag down to
            close.
          </Text>
          <Button widthStyle="fill" onPress={() => setDrawer(null)}>
            Done
          </Button>
        </View>
      </Drawer>

      <Drawer
        maxHeight="screen-sm"
        open={drawer === 'scroll'}
        scrollable
        onClose={() => setDrawer(null)}
      >
        <View className="flex flex-col gap-space-12">
          {Array.from({ length: 14 }).map((_, i) => (
            <Text
              key={i}
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
            >
              Scrollable drawer row {i + 1}
            </Text>
          ))}
          <Button widthStyle="fill" onPress={() => setDrawer(null)}>
            Close
          </Button>
        </View>
      </Drawer>

      <PageFooter className="border-t border-border">
        <Button icon={ArrowRight} widthStyle="fill" onPress={() => {}}>
          Fixed footer CTA
        </Button>
      </PageFooter>
    </Page>
  );
}
