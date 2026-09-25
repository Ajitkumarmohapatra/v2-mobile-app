import { useNomineesQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  FeedbackState,
  IconButton,
  QueryRecoveryState,
} from '@/components/app/_shared';
import { NomineeCard } from '@/components/app/profile/nominee-card';
import { NomineeSplitCard } from '@/components/app/profile/nominee-split-card';
import { SecuredNote } from '@/components/app/wealth/sip/secured-note';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { useNomineeForm } from '@/hooks/wealth/useNomineeForm';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import { MAX_NOMINEES } from '@/lib/wealth/nominee-split';
import { useUserStore } from '@/store/user/useUsersStore';
import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

export default function NomineeFormScreen() {
  return (
    <ErrorBoundary flow="profile" screen="nominee_form">
      <NomineeFormFlow />
    </ErrorBoundary>
  );
}

function NomineeFormFlow() {
  const storedUser = useUserStore((state) => state.user);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const nomineeId = typeof id === 'string' ? id : undefined;
  const { onBack } = useScreenBack(href(AppRoute.ProfileNominee));
  const nomineesQuery = useNomineesQuery({ enabled: Boolean(storedUser?.id) });
  const savedNominees = nomineesQuery.data ?? [];
  const selectedNominee = nomineeId
    ? savedNominees.find((entry) => entry.id === nomineeId)
    : undefined;
  const leaveToList = () => router.replace(href(AppRoute.ProfileNominee));
  const nomineeForm = useNomineeForm({
    nominees: savedNominees,
    record: selectedNominee,
    isReady: nomineesQuery.isSuccess && !nomineesQuery.isFetching,
  });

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

  if (
    nomineesQuery.isPending ||
    (!nomineeForm.isInitialized && nomineesQuery.isFetching)
  ) {
    return (
      <Page contentClassName="gap-6">
        <CardSkeleton height={5} />
        <CardSkeleton height={22} />
      </Page>
    );
  }

  if (nomineeForm.isSubmitted) {
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.PROFILE_NOMINEE}
          leftContent={<IconButton variant="back" onPress={leaveToList} />}
          pageName="Nominees"
        />
        <View className="flex-1 justify-center">
          <FeedbackState
            description="Your registrar will reflect the change on your folio within a few working days."
            icon={ShieldCheck}
            title={nomineeForm.isEditing ? 'Nominee updated' : 'Nominee added'}
            tone="info"
          />
        </View>
        <PageFooter>
          <Button size="lg" widthStyle="fill" onPress={leaveToList}>
            Done
          </Button>
        </PageFooter>
      </Page>
    );
  }

  if (nomineeForm.needsReload) {
    return (
      <Page contentClassName="justify-center">
        <FeedbackState
          title="Check your nominees"
          description={nomineeForm.saveError}
          actionLabel="Back to nominees"
          onAction={leaveToList}
        />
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

  if (nomineeId && !selectedNominee && !nomineeForm.isSubmitting) {
    return (
      <Page contentClassName="justify-center">
        <FeedbackState
          actionLabel="Back to nominees"
          description="It may have been removed already."
          title="That nominee is no longer there"
          onAction={leaveToList}
        />
      </Page>
    );
  }

  if (
    !nomineeId &&
    savedNominees.length >= MAX_NOMINEES &&
    !nomineeForm.isSubmitting
  ) {
    return (
      <Page contentClassName="justify-center">
        <FeedbackState
          title="You already have 3 nominees"
          description="Remove a nominee before adding another."
          actionLabel="Back to nominees"
          onAction={leaveToList}
        />
      </Page>
    );
  }

  let saveButtonStatus: 'default' | 'loading' | 'disabled' = 'default';
  if (nomineesQuery.isFetching) saveButtonStatus = 'disabled';
  if (nomineeForm.isSubmitting) saveButtonStatus = 'loading';

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.PROFILE_NOMINEE}
        leftContent={<IconButton variant="back" onPress={onBack} />}
        pageName={nomineeForm.isEditing ? 'Edit nominee' : 'Add nominee'}
      />

      <View className="gap-2">
        <PageHeading
          leadingText={nomineeForm.isEditing ? 'Edit this' : 'Add a'}
          highlightedText="nominee"
        />
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {nomineeForm.isEditing
            ? 'Changes go to your registrar as soon as you save.'
            : `A nominee can claim your investments without a will or a court order. You can register up to ${MAX_NOMINEES}.`}
        </Text>
      </View>

      <NomineeCard
        disabled={nomineeForm.isSubmitting}
        draft={nomineeForm.draft}
        errors={nomineeForm.errors}
        shakeSignal={nomineeForm.shakeSignal}
        onDateOfBirthChange={nomineeForm.setDateOfBirth}
        onFieldChange={nomineeForm.setField}
      />

      {nomineeForm.shouldShowSplit ? (
        <NomineeSplitCard
          disabled={nomineeForm.isSubmitting}
          error={nomineeForm.splitError}
          isDefaultSplit={nomineeForm.isDefaultSplit}
          splitRows={nomineeForm.split}
          subjectKey={nomineeForm.subjectKey}
          totalAllocation={nomineeForm.splitTotal}
          onShareChange={nomineeForm.setShare}
          onResetShares={nomineeForm.resetShares}
        />
      ) : null}

      <PageFooter>
        <View className="w-full gap-4">
          {nomineeForm.saveError ? (
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-semantic-error">
              {nomineeForm.saveError}
            </Text>
          ) : null}
          <Button
            size="lg"
            status={saveButtonStatus}
            widthStyle="fill"
            onPress={() => void nomineeForm.submit()}
          >
            {nomineeForm.isEditing ? 'Save changes' : 'Add nominee'}
          </Button>
          <SecuredNote>Encrypted and shared only with your RTA</SecuredNote>
        </View>
      </PageFooter>
    </Page>
  );
}
