import { IconButton } from '@/components/app/_shared';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { Badge } from '@/components/ui-v2/badge';
import { Button, ButtonSkeleton } from '@/components/ui-v2/button';
import { Card, CardSkeleton } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import type { MandateBankSummary } from '@/hooks/wealth/sip/bank-account/mandate';
import { FAQPage } from '@/lib/faq';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { MandateTone } from '@/lib/wealth/mandate-copy';
import {
  PAYMENT_ABOUT,
  PAYMENT_ABOUT_TITLE,
  type PaymentStateAction,
  type PaymentStateCopy,
} from '@/lib/wealth/payment-screen-model';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import { CircleCheck, Lock } from 'lucide-react-native';
import { Skeleton } from 'moti/skeleton';
import { useColorScheme } from 'nativewind';
import { type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

const PAGE_NAME = 'Complete payment';

const TONE_BOX: Record<MandateTone, string> = {
  info: 'border-semantic-info bg-semantic-info-bg',
  warning: 'border-semantic-warning bg-semantic-warn-bg',
  error: 'border-semantic-error bg-semantic-error-bg',
  success: 'border-semantic-success bg-semantic-succ-bg',
};

const TONE_TEXT: Record<MandateTone, string> = {
  info: 'text-semantic-info',
  warning: 'text-semantic-warning',
  error: 'text-semantic-error',
  success: 'text-semantic-success',
};

interface PaymentStateScreenProps {
  copy?: PaymentStateCopy;
  amount?: number | null;
  bank?: MandateBankSummary;
  busy?: boolean;
  loading?: boolean;
  errorLine?: string;
  noticeLine?: string;
  faqPage?: FAQPage;
  orderId?: string | null;
  children?: ReactNode;
  onBack?: () => void;
  actions?: PaymentStateAction[];
}

function PaymentAmount({ amount }: { amount: number }) {
  return (
    <View className="w-full gap-1">
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        Amount
      </Text>
      <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
        <Numerals className="font-mulish-bold">
          {formatTransactionAmount(amount)}
        </Numerals>
      </Text>
    </View>
  );
}

function PaidFrom({ bank }: { bank: MandateBankSummary }) {
  const colors = useThemeColors();

  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Paid from
      </Text>
      <Card
        align="center"
        bg="card"
        contentClassName="gap-3 p-4"
        orientation="horizontal"
        width="fill"
      >
        <BankLogoBadge logo={bank.logo} size={40} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text
            className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            ellipsizeMode="tail"
            numberOfLines={1}
          >
            {bank.holderName}
          </Text>
          <Text
            className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
            ellipsizeMode="tail"
            numberOfLines={1}
          >
            <Numerals>{bank.accountLabel}</Numerals>
          </Text>
        </View>
        <Badge
          className="shrink-0"
          icon={<Lock color={colors.semantic.success} size={12} />}
          shape="pill"
          size="xs"
          variant="success"
        >
          Locked
        </Badge>
      </Card>
    </View>
  );
}

function StateNotice({
  copy,
  busy,
}: {
  copy: PaymentStateCopy;
  busy: boolean;
}) {
  return (
    <View
      className={cn(
        'w-full flex-row  items-center gap-3 rounded-xl border p-3',
        TONE_BOX[copy.tone],
      )}
    >
      <View className="size-6 shrink-0 items-center justify-center">
        {busy ? (
          <ActivityIndicator size="small" />
        ) : (
          <NativeWindLucideIcon
            className={TONE_TEXT[copy.tone]}
            icon={copy.icon}
            size={20}
          />
        )}
      </View>
      <Text
        className={cn(
          'min-w-0 flex-1 font-mulish-bold text-mobile-secondary-text leading-[150%]',
          TONE_TEXT[copy.tone],
        )}
      >
        <Numerals>{copy.body}</Numerals>
      </Text>
    </View>
  );
}

function PaymentStateSkeleton() {
  const { colorScheme } = useColorScheme();
  const colorMode = colorScheme === 'dark' ? 'dark' : 'light';

  return (
    <>
      <View className="w-full gap-3">
        <Skeleton colorMode={colorMode} height={28} radius={8} width="70%" />
        <Skeleton colorMode={colorMode} height={28} radius={8} width="45%" />
        <View className="w-full gap-2 pt-1">
          <Skeleton colorMode={colorMode} height={14} radius={6} width="90%" />
          <Skeleton colorMode={colorMode} height={14} radius={6} width="55%" />
        </View>
      </View>
      <View className="w-full gap-1">
        <Skeleton colorMode={colorMode} height={14} radius={6} width="25%" />
        <Skeleton colorMode={colorMode} height={28} radius={8} width="40%" />
      </View>
      <View className="w-full gap-2">
        <Skeleton colorMode={colorMode} height={18} radius={6} width="40%" />
        <CardSkeleton height={4.5} radius={1.5} />
      </View>
      <CardSkeleton height={3.5} radius={0.75} />
      <CardSkeleton height={9} radius={1.5} />
    </>
  );
}

function AboutThisPayment() {
  const colors = useThemeColors();

  return (
    <Card
      bg="card"
      border
      borderClassName="border-border-accent"
      contentClassName="gap-3 p-4"
      width="fill"
    >
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {PAYMENT_ABOUT_TITLE}
      </Text>
      {PAYMENT_ABOUT.map((point) => (
        <View key={point} className="w-full flex-row items-start gap-2">
          <View className="pt-[3px]">
            <CircleCheck color={colors.semantic.success} size={16} />
          </View>
          <Text className="min-w-0 flex-1 font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>{point}</Numerals>
          </Text>
        </View>
      ))}
    </Card>
  );
}

export function PaymentStateScreen({
  copy,
  amount,
  bank,
  busy = false,
  loading = false,
  errorLine,
  noticeLine,
  faqPage = FAQPage.SIP_PAYMENT,
  orderId,
  children,
  onBack,
  actions = [],
}: PaymentStateScreenProps) {
  const pending = loading || !copy;

  const payable =
    amount != null && Number.isFinite(amount) && amount > 0 ? amount : null;

  return (
    <Page keyboardAware={false} contentClassName="gap-6">
      <PageHeader
        faqPage={faqPage}
        pageName={PAGE_NAME}
        leftContent={
          onBack ? <IconButton variant="back" onPress={onBack} /> : null
        }
      />

      {pending ? (
        <PaymentStateSkeleton />
      ) : (
        <>
          <View className="w-full gap-3">
            <PageHeading
              highlightedText={copy.headingAccent}
              leadingText={copy.headingLead}
            />
            {payable != null ? <PaymentAmount amount={payable} /> : null}
          </View>

          {bank ? <PaidFrom bank={bank} /> : null}

          <StateNotice busy={busy} copy={copy} />

          {errorLine ? (
            <Text className="w-full font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {errorLine}
            </Text>
          ) : null}
          {/* 
          {noticeLine ? (
            <Text className="w-full font-mulish text-mobile-secondary-text leading-[150%] text-text-tertiary">
              {noticeLine}
            </Text>
          ) : null} */}

          <AboutThisPayment />
          {children}
        </>
      )}
      {pending || actions.length ? (
        <PageFooter>
          <View className="w-full gap-2">
            {pending ? (
              <ButtonSkeleton height={3.5} />
            ) : (
              actions.map((action) => {
                let status: 'default' | 'loading' | 'disabled' = 'default';
                if (action.loading) status = 'loading';
                else if (action.disabled) status = 'disabled';

                return (
                  <Button
                    key={action.label}
                    size="lg"
                    status={status}
                    variant={action.variant ?? 'default'}
                    widthStyle="fill"
                    onPress={action.onPress}
                  >
                    {action.label}
                  </Button>
                );
              })
            )}
          </View>
        </PageFooter>
      ) : null}
    </Page>
  );
}
