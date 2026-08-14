import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { BankLogoBadge } from '@/components/app/wealth/bank-account/bank-logo-badge';
import { Badge } from '@/components/ui-v2/badge';
import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import type { MandateBankSummary } from '@/hooks/wealth/sip/bank-account/mandate';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  MANDATE_ABOUT,
  MANDATE_HELP_ITEMS,
  type MandateStateCopy,
  type MandateTone,
} from '@/lib/wealth/mandate-copy';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';
import { CircleCheck, Lock, Sparkle } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

const FLOW = 'wealth_mandate';
const PAGE_NAME = 'Set autopay';

/** Surface + border of the one toned strip a state is allowed. */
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

export interface MandateStateAction {
  label: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
}

export interface MandateStateScreenProps {
  copy: MandateStateCopy;
  /** Back control. Omit for a state the user must not step out of. */
  onBack?: () => void;
  /** The account AutoPay debits. Omitted when it cannot be named — never gated on. */
  bank?: MandateBankSummary;
  /** Replaces the state strip's icon with a spinner. */
  busy?: boolean;
  /** Holds the body as a spinner — for a state whose content has not arrived. */
  loading?: boolean;
  /** In the error colour — the bank's reason, or ours. */
  errorLine?: string;
  /** Muted — context that is not a failure. */
  noticeLine?: string;
  /** Tags this screen's support escalation. */
  helpScreen?: string;
  /** Rendered between the copy and the footer. */
  children?: ReactNode;
  /** Footer buttons, in order. The first is the primary. */
  actions?: MandateStateAction[];
}

/** The sparkle bullets under the heading. */
function Highlights({ items }: { items: readonly string[] }) {
  const colors = useThemeColors();

  if (!items.length) return null;

  return (
    <View className="w-full gap-2">
      {items.map((item) => (
        <View key={item} className="w-full flex-row items-start gap-2">
          <View className="pt-[3px]">
            <Sparkle
              color={colors.brand.secondary}
              fill={colors.brand.secondary}
              size={14}
            />
          </View>
          <Text className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            <Numerals>{item}</Numerals>
          </Text>
        </View>
      ))}
    </View>
  );
}

/** `Debited from` — the account the mandate is tied to, and cannot be moved off. */
function DebitedFrom({ bank }: { bank: MandateBankSummary }) {
  const colors = useThemeColors();

  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        Debited from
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
        {/*
          Stated, not offered. Core-server refuses to move an order's bank once
          a mandate exists on it, so a control here would fail — the badge says
          why the account cannot be swapped from this step.
        */}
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

/** The one toned line a state gets. Its icon carries the state wordlessly. */
function StateNotice({
  copy,
  busy,
}: {
  copy: MandateStateCopy;
  busy: boolean;
}) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center gap-3 rounded-small-card border p-3',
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

/** `About your payments` — true of every state, so shared by all of them. */
function AboutPayments() {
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
        {MANDATE_ABOUT.title}
      </Text>
      {MANDATE_ABOUT.points.map((point) => (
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

/**
 * The shell every AutoPay screen renders in.
 *
 * Init, authorisation, success and failure were four hand-rolled copies of the
 * same step, each deciding its own icon, heading split, spinner placement and
 * footer rules from its own booleans — which is how one step came to read as
 * four different flows. There is one layout now, in the order the design fixed
 * it: heading, what this state means, the account being debited, the one toned
 * line that state owns, what the payment is, then the actions.
 *
 * A state supplies its copy (from `MANDATE_COPY`) and its actions. It may not
 * supply a layout.
 */
export function MandateStateScreen({
  copy,
  onBack,
  bank,
  busy = false,
  loading = false,
  errorLine,
  noticeLine,
  helpScreen = 'mandate',
  children,
  actions = [],
}: MandateStateScreenProps) {
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <Page contentClassName="gap-6">
        <PageHeader
          pageName={PAGE_NAME}
          leftContent={
            onBack ? <IconButton variant="back" onPress={onBack} /> : null
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <Stepper
          currentStep={SIP_SETUP_STEP.mandate}
          totalSteps={SIP_SETUP_TOTAL_STEPS}
        />

        <View className="w-full gap-3">
          <PageHeading
            highlightedText={copy.headingAccent}
            leadingText={copy.headingLead}
          />
          <Highlights items={copy.highlights} />
        </View>

        {loading ? (
          <View className="w-full flex-1 items-center justify-center">
            <ActivityIndicator size="large" />
          </View>
        ) : (
          <>
            {bank ? <DebitedFrom bank={bank} /> : null}

            <StateNotice busy={busy} copy={copy} />

            {errorLine ? (
              <Text className="w-full font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
                {errorLine}
              </Text>
            ) : null}

            {noticeLine ? (
              <Text className="w-full font-mulish text-mobile-secondary-text leading-[150%] text-text-tertiary">
                {noticeLine}
              </Text>
            ) : null}

            <AboutPayments />

            {children}
          </>
        )}

        {actions.length ? (
          <PageFooter>
            <View className="w-full gap-2">
              {actions.map((action) => (
                <Button
                  key={action.label}
                  size="lg"
                  status={action.loading ? 'loading' : 'default'}
                  variant={
                    action.variant === 'secondary' ? 'secondary' : 'default'
                  }
                  widthStyle="fill"
                  onPress={action.onPress}
                >
                  {action.label}
                </Button>
              ))}
            </View>
          </PageFooter>
        ) : null}
      </Page>

      <HelpDrawer
        items={MANDATE_HELP_ITEMS}
        supportContext={{ flow: FLOW, screen: helpScreen }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
