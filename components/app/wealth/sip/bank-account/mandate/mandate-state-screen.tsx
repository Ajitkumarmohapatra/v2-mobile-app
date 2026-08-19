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
import {
  MANDATE_ABOUT,
  type MandateStateCopy,
  type MandateTone,
} from '@/lib/wealth/mandate-copy';
import { CircleCheck, Lock, Sparkle } from 'lucide-react-native';
import { Skeleton } from 'moti/skeleton';
import { useColorScheme } from 'nativewind';
import { type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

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
  /**
   * The state's copy. Absent only while `loading`, which is the one case where
   * this screen has no state to name yet.
   */
  copy?: MandateStateCopy;
  /** Back control. Omit for a state the user must not step out of. */
  onBack?: () => void;
  /** The account AutoPay debits. Omitted when it cannot be named — never gated on. */
  bank?: MandateBankSummary;
  /** Replaces the state strip's icon with a spinner. */
  busy?: boolean;
  /** Holds the body as a skeleton — for a state whose reads have not landed. */
  loading?: boolean;
  /** In the error colour — the bank's reason, or ours. */
  errorLine?: string;
  /** Muted — context that is not a failure. */
  noticeLine?: string;
  /** The FAQ context this state belongs to — tags its support escalation. */
  faqPage?: FAQPage;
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
              size={10}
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

/**
 * This screen's own shape while its reads land — deliberately not a spinner.
 *
 * It renders *inside* the same `Page` the settled screen uses, so arriving at
 * an answer swaps this body out instead of remounting the page around it. A
 * centred spinner used to be returned from a `Page` of its own, which made
 * every transition into a state a full remount of the frame, the scroller and
 * the footer — the whole screen visibly blinking on arrival.
 *
 * Each block stands where the real one does, at roughly its height, so nothing
 * jumps when the copy replaces it.
 */
function MandateStateSkeleton() {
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
      {/* `Debited from`, its card, the toned state line, then `About your payments`. */}
      <View className="w-full gap-2">
        <Skeleton colorMode={colorMode} height={18} radius={6} width="40%" />
        <CardSkeleton height={4.5} radius={1.5} />
      </View>
      <CardSkeleton height={3.5} radius={0.75} />
      <CardSkeleton height={9} radius={1.5} />
    </>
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
  faqPage = FAQPage.MANDATE,
  children,
  actions = [],
}: MandateStateScreenProps) {
  /*
    One tree for every state, settled or not.

    The header, the frame, the scroller and the footer are rendered by the same
    elements whether the reads have landed or not — only the body between them
    changes. Returning a different root for "still loading" is what made a
    single frame of an unsettled read remount the entire page.
  */
  const pending = loading || !copy;

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={faqPage}
        pageName={PAGE_NAME}
        leftContent={
          onBack ? <IconButton variant="back" onPress={onBack} /> : null
        }
      />

      {pending ? (
        <MandateStateSkeleton />
      ) : (
        <>
          <View className="w-full gap-3">
            <PageHeading
              highlightedText={copy.headingAccent}
              leadingText={copy.headingLead}
            />
            <Highlights items={copy.highlights} />
          </View>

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

      {/*
        The footer keeps its place through the wait: a CTA that appears only
        once the reads land moves everything above it on arrival, which is the
        same jump the skeleton exists to prevent.
      */}
      {pending || actions.length ? (
        <PageFooter>
          <View className="w-full gap-2">
            {pending ? (
              <ButtonSkeleton height={3.5} />
            ) : (
              actions.map((action) => (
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
              ))
            )}
          </View>
        </PageFooter>
      ) : null}
    </Page>
  );
}
