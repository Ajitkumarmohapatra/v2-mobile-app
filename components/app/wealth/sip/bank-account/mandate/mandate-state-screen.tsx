import type { ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';
import type { MandateStateCopy } from '@/lib/wealth/mandate-copy';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';

/** Big enough to be the thing the eye lands on, per the empty-ish layout. */
const STATE_ICON_SIZE = 72;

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
  /** Replaces the icon badge with a spinner. */
  busy?: boolean;
  /** Second line, in the error colour — the bank's reason, or ours. */
  errorLine?: string;
  /** Third line, muted — context that is not a failure. */
  noticeLine?: string;
  /** Rendered between the copy and the footer. */
  children?: ReactNode;
  /** Footer buttons, in order. The first is the primary. */
  actions?: MandateStateAction[];
}

/**
 * The shell every AutoPay state screen renders in.
 *
 * Init, success and failure were three hand-rolled copies of the same layout,
 * each deciding its own icon, heading split, spinner placement and footer rules
 * from its own booleans — which is how they drifted into showing a spinner over
 * a state that had already failed, and a footer with nothing in it. There is one
 * layout now; a state supplies its copy (from `MANDATE_COPY`) and its actions.
 */
export function MandateStateScreen({
  copy,
  onBack,
  busy = false,
  errorLine,
  noticeLine,
  children,
  actions = [],
}: MandateStateScreenProps) {
  return (
    <Page contentClassName="gap-6">
      <PageHeader
        leftContent={
          onBack ? <IconButton variant="back" onPress={onBack} /> : null
        }
      />

      <Stepper
        currentStep={SIP_SETUP_STEP.mandate}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />

      <PageHeading
        className="text-center"
        highlightedText={copy.headingAccent}
        leadingText={copy.headingLead}
      />

      <View className="w-full flex-1 items-center justify-center gap-6">
        <View
          className={cn(
            'size-[120px] items-center justify-center rounded-full',
            copy.iconWrapClass,
          )}
        >
          {busy ? (
            <ActivityIndicator size="large" />
          ) : (
            <NativeWindLucideIcon
              className={copy.iconClass}
              icon={copy.icon}
              size={STATE_ICON_SIZE}
              strokeWidth={1.5}
            />
          )}
        </View>

        <Text className="w-full text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {copy.body}
        </Text>

        {errorLine ? (
          <Text className="w-full text-center font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
            {errorLine}
          </Text>
        ) : null}

        {noticeLine ? (
          <Text className="w-full text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-tertiary">
            {noticeLine}
          </Text>
        ) : null}

        {children}
      </View>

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
  );
}
