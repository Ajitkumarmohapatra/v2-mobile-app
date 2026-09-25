import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useNomineesQuery,
  useSaveNomineesMutation,
} from '@/api/queries/wealth/useWealthQueries';
import type { NomineeRecord } from '@/api/types/wealth';
import {
  FeedbackState,
  IconButton,
  QueryRecoveryState,
} from '@/components/app/_shared';
import { NomineeSummaryCard } from '@/components/app/profile/nominee-summary-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Dialog } from '@/components/ui-v2/dialog';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, nomineeEditRoute } from '@/lib/routes';
import {
  buildNomineeListAfterRemoval,
  readNomineeSaveError,
} from '@/lib/wealth/nominee';
import { MAX_NOMINEES, shareWarning } from '@/lib/wealth/nominee-split';
import { useUserStore } from '@/store/user/useUsersStore';
import { router } from 'expo-router';
import { Plus, UserRoundPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

export default function NomineeListScreen() {
  return (
    <ErrorBoundary flow="profile" screen="nominee_list">
      <NomineeListFlow />
    </ErrorBoundary>
  );
}

function NomineeListFlow() {
  const storedUser = useUserStore((state) => state.user);
  const { onBack } = useScreenBack(href(AppRoute.Profile));
  const nomineesQuery = useNomineesQuery({ enabled: Boolean(storedUser?.id) });
  const saveNominees = useSaveNomineesMutation();
  const [nomineeToRemove, setNomineeToRemove] = useState<NomineeRecord>();
  const [removalMessage, setRemovalMessage] = useState<string>();
  const [removalError, setRemovalError] = useState<string>();

  const nominees = nomineesQuery.data ?? [];
  const shareWarningMessage = shareWarning(nominees);

  function openAddNominee() {
    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_NOMINEE_ADD_OPENED, {
      nominee_count: nominees.length,
    });
    router.push(nomineeEditRoute());
  }

  function openEditNominee(nomineeId: string) {
    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_NOMINEE_EDIT_OPENED, {
      nominee_count: nominees.length,
    });
    router.push(nomineeEditRoute(nomineeId));
  }

  async function removeSelectedNominee() {
    if (!nomineeToRemove || nomineesQuery.isFetching || nomineesQuery.isError)
      return;
    if (!nominees.some((record) => record.id === nomineeToRemove.id)) {
      setNomineeToRemove(undefined);
      setRemovalMessage(
        'Your nominees have changed. Check the list before removing anyone.',
      );
      return;
    }
    setRemovalError(undefined);
    try {
      const remainingNominees = buildNomineeListAfterRemoval(
        nominees,
        nomineeToRemove.id,
      );
      await saveNominees.mutateAsync(remainingNominees);
      setRemovalMessage(
        remainingNominees.length
          ? `${nomineeToRemove.name} removed. Shares are now split evenly.`
          : `${nomineeToRemove.name} removed. You have no nominees on this account.`,
      );
      logEvent(ANALYTICS_EVENT_NAMES.PROFILE_NOMINEE_REMOVED, {
        nominee_count: nominees.length - 1,
      });
      haptics.success();
      setNomineeToRemove(undefined);
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/nominees',
        flow: 'profile',
        screen: 'nominee_list',
        action: 'delete',
      });
      const saveFailure = readNomineeSaveError(
        cause,
        -1,
        nominees
          .filter((record) => record.id !== nomineeToRemove.id)
          .map((record) => record.name),
      );
      if (saveFailure.outcomeUnknown) {
        setNomineeToRemove(undefined);
        setRemovalMessage(saveFailure.message);
      } else {
        setRemovalError(saveFailure.message);
      }
      haptics.error();
    }
  }

  function openRemovalDialog(nominee: NomineeRecord) {
    setRemovalError(undefined);
    setNomineeToRemove(nominee);
  }

  function closeRemovalDialog() {
    if (!saveNominees.isPending) setNomineeToRemove(undefined);
  }

  const confirmRemove = useSubmitGuard(removeSelectedNominee);

  if (!storedUser?.id) {
    return (
      <Page contentClassName="justify-center">
        <FeedbackState
          actionLabel="Sign in"
          description="Sign in again to manage your nominees."
          title="Nominees unavailable"
          onAction={() => router.replace(href(AppRoute.SignupVerifyMobile))}
        />
      </Page>
    );
  }

  if (nomineesQuery.isPending) {
    return (
      <Page contentClassName="gap-6">
        <CardSkeleton height={5} />
        <CardSkeleton height={14} />
        <CardSkeleton height={14} />
      </Page>
    );
  }

  if (nomineesQuery.isError) {
    return (
      <Page contentClassName="justify-center">
        <QueryRecoveryState
          error={nomineesQuery.error}
          retrying={nomineesQuery.isRefetching}
          title="Couldn't load your nominees"
          onRetry={() => void nomineesQuery.refetch()}
        />
      </Page>
    );
  }

  const hasMaximumNominees = nominees.length >= MAX_NOMINEES;
  const areNomineeActionsDisabled =
    saveNominees.isPending || nomineesQuery.isFetching;
  const isAddDisabled = hasMaximumNominees || areNomineeActionsDisabled;
  let removeButtonStatus: 'default' | 'loading' | 'disabled' = 'default';
  if (nomineesQuery.isFetching) removeButtonStatus = 'disabled';
  if (saveNominees.isPending) removeButtonStatus = 'loading';

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.PROFILE_NOMINEE}
        leftContent={<IconButton variant="back" onPress={onBack} />}
        pageName="Nominees"
      />

      {removalMessage ? (
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          {removalMessage}
        </Text>
      ) : null}

      {nominees.length === 0 ? (
        <>
          <View className="gap-2">
            <PageHeading leadingText="Add a" highlightedText="nominee" />
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              A nominee can claim your investments without a will or a court
              order. You can register up to {MAX_NOMINEES}.
            </Text>
          </View>
          <FeedbackState
            description="Nobody is nominated on your investment account yet."
            icon={UserRoundPlus}
            title="No nominee added"
          />
        </>
      ) : (
        <>
          <View className="gap-2">
            <PageHeading leadingText="Your" highlightedText="nominees" />
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              {nominees.length === 1
                ? 'One nominee, inheriting your whole holding.'
                : `${nominees.length} nominees, sharing your holding between them.`}
            </Text>
          </View>

          {shareWarningMessage ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-warning">
              {shareWarningMessage}
            </Text>
          ) : null}

          {nominees.map((nominee, index) => (
            <NomineeSummaryCard
              key={nominee.id}
              areActionsDisabled={areNomineeActionsDisabled}
              index={index}
              nominee={nominee}
              nomineeCount={nominees.length}
              onRemove={() => openRemovalDialog(nominee)}
              onEdit={() => openEditNominee(nominee.id)}
            />
          ))}

          {hasMaximumNominees ? (
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
              You have the maximum of {MAX_NOMINEES} nominees. Remove one to add
              somebody else.
            </Text>
          ) : null}
        </>
      )}

      <PageFooter>
        <Button
          icon={Plus}
          iconPosition="left"
          size="lg"
          status={isAddDisabled ? 'disabled' : 'default'}
          widthStyle="fill"
          onPress={openAddNominee}
        >
          Add nominee
        </Button>
      </PageFooter>

      <Dialog
        dismissable={!saveNominees.isPending}
        open={Boolean(nomineeToRemove)}
        onClose={closeRemovalDialog}
      >
        <View className="gap-4">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Remove {nomineeToRemove?.name?.trim() || 'this nominee'}?
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            {nominees.length > 1
              ? 'They stop being a nominee on your investment account, and the remaining shares are split evenly.'
              : 'Your investment account will have no nominee at all, so your family would need succession paperwork to claim it.'}
          </Text>
          {removalError ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {removalError}
            </Text>
          ) : null}
          <View className="flex-row gap-2">
            <Button
              className="flex-1"
              status={saveNominees.isPending ? 'disabled' : 'default'}
              variant="secondary"
              onPress={closeRemovalDialog}
            >
              Keep
            </Button>
            <Button
              className="flex-1"
              status={removeButtonStatus}
              variant="destructive"
              onPress={() => void confirmRemove()}
            >
              Remove
            </Button>
          </View>
        </View>
      </Dialog>
    </Page>
  );
}
