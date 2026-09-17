import { IconButton } from '@/components/app/_shared';
import { Button, ButtonSkeleton } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import type { MandateBankSummary } from '@/hooks/wealth/sip/bank-account/mandate';
import { FAQPage } from '@/lib/faq';
import type { MandateStateCopy } from '@/lib/wealth/mandate-copy';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { BankAccountCard } from '../accounts/bank-account-card';
import { BankNote, BankProgress, BankVerdictBadge } from '../bank-progress';

export interface MandateStateAction {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}
export interface MandateStateScreenProps {
  copy?: MandateStateCopy;
  phase?: 'pending' | 'approved' | 'failed';
  contribution?: string;
  nextStep?: 'details' | 'setup';
  onBack?: () => void;
  bank?: MandateBankSummary;
  loading?: boolean;
  errorLine?: string;
  noticeLine?: string;
  faqPage?: FAQPage;
  children?: ReactNode;
  actions?: MandateStateAction[];
}

export function MandateStateScreen({
  copy,
  phase,
  contribution,
  nextStep,
  onBack,
  bank,
  loading = false,
  errorLine,
  noticeLine,
  faqPage = FAQPage.MANDATE,
  children,
  actions = [],
}: MandateStateScreenProps) {
  const pending = loading || !copy;
  const verdict =
    phase === 'approved'
      ? 'success'
      : phase === 'failed'
        ? 'failed'
        : 'pending';
  const terminal = phase === 'approved' || phase === 'failed';
  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={faqPage}
        pageName="Setup AutoPay"
        leftContent={
          onBack ? <IconButton variant="back" onPress={onBack} /> : null
        }
      />
      {pending ? (
        <>
          <CardSkeleton height={5} />
          <CardSkeleton height={7} />
          <CardSkeleton height={12} />
        </>
      ) : (
        <>
          {phase === 'failed' ? <BankVerdictBadge failed /> : null}
          <View className="gap-3">
            <PageHeading
              icon={
                phase === 'approved' ? (
                  <BankVerdictBadge variant="inline" />
                ) : undefined
              }
              leadingText={copy.headingLead}
              highlightedText={copy.headingAccent}
              className={phase === 'failed' ? 'text-center' : undefined}
              highlightedTextClassName={
                phase === 'failed' ? 'text-semantic-error' : undefined
              }
            />
            {!terminal ? (
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
                {copy.highlights.join(' ')}
              </Text>
            ) : null}
          </View>
          {bank ? (
            <View className="gap-3">
              {!terminal ? (
                <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
                  Use the same bank account
                </Text>
              ) : null}
              <BankAccountCard account={bank} selected={!terminal} />
            </View>
          ) : null}
          {phase ? (
            <BankProgress
              mode="mandate"
              verdict={verdict}
              contribution={contribution}
              nextStep={nextStep}
            />
          ) : (
            <BankNote>{copy.body}</BankNote>
          )}
          {phase === 'failed' ? (
            <BankNote info>
              SIP is not setup yet. You need to first activate UPI AutoPay to
              start investing.
            </BankNote>
          ) : null}
          {phase === 'approved' ? (
            <BankNote info>
              No money is invested yet. Your SIP investment begins after you
              confirm with an OTP.
            </BankNote>
          ) : null}
          {errorLine ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {errorLine}
            </Text>
          ) : null}
          {noticeLine ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              {noticeLine}
            </Text>
          ) : null}
          {children}
        </>
      )}
      {pending || actions.length ? (
        <PageFooter>
          {pending ? (
            <ButtonSkeleton height={3.5} />
          ) : (
            actions.map((action) => (
              <Button
                key={action.label}
                size="lg"
                widthStyle="fill"
                status={
                  action.loading
                    ? 'loading'
                    : action.disabled
                      ? 'disabled'
                      : 'default'
                }
                variant={
                  action.variant === 'secondary' ? 'secondary' : 'default'
                }
                onPress={action.onPress}
              >
                {action.label}
              </Button>
            ))
          )}
        </PageFooter>
      ) : null}
    </Page>
  );
}
