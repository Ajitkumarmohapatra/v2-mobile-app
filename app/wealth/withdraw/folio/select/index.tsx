import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { useRedemptionInfoQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { AvailableToWithdrawCard } from '@/components/app/home/withdraw/available-to-withdraw-card';
import { BorrowFundsBanner } from '@/components/app/home/withdraw/borrow-funds-banner';
import { FolioSelectRow } from '@/components/app/home/withdraw/folio-select-row';
import { OrDivider } from '@/components/app/home/withdraw/or-divider';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import {
  WITHDRAW_FAQ_ITEMS,
  WITHDRAW_FOLIOS,
  type WithdrawFolio,
} from '@/lib/mock/withdraw-data';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useWealthRedemptionFlowStore } from '@/store/wealth';

const FLOW = 'wealth_withdraw';

function SelectFoliosFlow() {
  const query = useRedemptionInfoQuery();
  const [helpVisible, setHelpVisible] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  // The withdraw overview is the one step before this one.
  const { onBack } = useScreenBack(href(AppRoute.WealthWithdraw));
  const folios = useMemo<WithdrawFolio[]>(
    () =>
      (query.data ?? [])
        .filter(
          (item) =>
            Boolean(item.fundId?.trim()) &&
            Number(item.maxRedemptionAmount) > 0,
        )
        .map((item, index) => {
          const mock = WITHDRAW_FOLIOS[index % WITHDRAW_FOLIOS.length];
          return {
            id: item.fundId,
            folioNumber: mock?.folioNumber ?? '23137709',
            fundName: mock?.fundName ?? `Fund ${index + 1}`,
            amount: `₹${Math.round(Number(item.maxRedemptionAmount)).toLocaleString('en-IN')}`,
            returns: mock?.returns ?? '₹350 (+2.33)',
          };
        }),
    [query.data],
  );
  const totalAvailable = useMemo(
    () =>
      (query.data ?? []).reduce(
        (total, item) =>
          total + Math.max(0, Number(item.maxRedemptionAmount) || 0),
        0,
      ),
    [query.data],
  );

  useEffect(() => {
    if (folios.length && !folios.some((folio) => folio.id === selectedId)) {
      setSelectedId(folios[0]?.id ?? '');
    }
  }, [folios, selectedId]);

  useEffect(() => {
    if (!query.error) return;
    logApiError(query.error, {
      api: 'wealth/redemption/info',
      flow: FLOW,
      screen: 'select_fund',
      action: 'load',
    });
  }, [query.error]);

  const runRetry = useCallback(async () => {
    try {
      await query.refetch({ throwOnError: true });
    } catch (error) {
      logApiError(error, {
        api: 'wealth/redemption/info',
        flow: FLOW,
        screen: 'select_fund',
        action: 'retry',
      });
    }
  }, [query]);
  const retry = useSubmitGuard(runRetry);

  if (query.isLoading && !query.data) {
    return (
      <Page contentClassName="gap-space-16">
        <CardSkeleton height={4} />
        <CardSkeleton height={10} />
        <CardSkeleton height={16} />
      </Page>
    );
  }

  if (query.isError && !query.data) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(query.error, {
            api: 'wealth/redemption/info',
            fallback: 'Check your connection and try again.',
          })}
          loading={query.isRefetching}
          title="Could not load your funds"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  if (!folios.length) {
    return (
      <Page>
        {/*
          Home, not the withdraw overview: with nothing redeemable that screen
          shows the same empty state, and bouncing between two of them is worse
          than leaving the flow.
        */}
        <FeedbackState
          actionLabel="Go home"
          description="There are no redeemable funds to select."
          title="No funds available"
          onAction={() => returnToScreen(href(AppRoute.Home))}
        />
      </Page>
    );
  }

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw funds"
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <AvailableToWithdrawCard
          amount={totalAvailable}
          infoMessage="You'll lose the power of compounding on your investments. Try LAMF instead"
        />

        <View className="w-full gap-space-8">
          <View className="w-full flex-row items-center gap-space-8">
            <CheckboxInput
              boxClassName={cn(
                !selectedId && 'border-border-accent bg-bg-input-field',
              )}
              checked={Boolean(selectedId)}
              className="w-auto shrink-0"
              size="sm"
              onCheckedChange={() =>
                setSelectedId(selectedId ? '' : (folios[0]?.id ?? ''))
              }
            />
            <Text className="font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary">
              Select a folios
            </Text>
          </View>

          {folios.map((folio) => (
            <FolioSelectRow
              key={folio.id}
              folio={folio}
              selected={selectedId === folio.id}
              onToggle={() => setSelectedId(folio.id)}
            />
          ))}
        </View>

        <OrDivider />
        <BorrowFundsBanner />

        <PageFooter>
          <Button
            status={!selectedId ? 'disabled' : 'default'}
            size="lg"
            widthStyle="fill"
            onPress={() => {
              if (!selectedId) return;
              useWealthRedemptionFlowStore.getState().setRedemptionDraft({
                fundId: selectedId,
                amount: null,
                requestId: null,
              });
              router.push(href(AppRoute.WealthWithdrawAmount));
            }}
          >
            Continue
          </Button>
        </PageFooter>
      </Page>

      <HelpDrawer
        items={WITHDRAW_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}

export default function SelectFoliosScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="select_fund">
      <SelectFoliosFlow />
    </ErrorBoundary>
  );
}
