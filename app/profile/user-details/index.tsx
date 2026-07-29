import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useGetUserBankAccountsQuery,
  useGetUserQuery,
} from '@/api/queries/user/useUsersQueries';
import type { BankAccountResponseDto } from '@/api/types/user.types';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { DetailCard, ProfileAvatar } from '@/components/app/profile/profile-ui';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import {
  formatDateOfBirth,
  formatIndiaMobile,
  fullNameFromUser,
  userDisplayInitials,
} from '@/lib/user-display';
import { useUserStore } from '@/store/user/useUsersStore';
import { router } from 'expo-router';
import {
  CalendarDays,
  Landmark,
  Mail,
  Phone,
  UserRound,
  VenusAndMars,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo } from 'react';
import { Text, View } from 'react-native';

function primarySavingsBankName(
  accounts: BankAccountResponseDto[] | undefined,
): string {
  if (!accounts?.length) return '—';
  const savings = accounts.find(
    (account) => account.accountType?.toUpperCase() === 'SAVINGS',
  );
  return savings?.bankName?.trim() || accounts[0]?.bankName?.trim() || '—';
}

export default function UserDetailsScreen() {
  return (
    <ErrorBoundary flow="profile" screen="account_details">
      <UserDetailsFlow />
    </ErrorBoundary>
  );
}

function UserDetailsFlow() {
  const storedUser = useUserStore((state) => state.user);
  const setUser = useUserStore((state) => state.setUser);
  const profileQuery = useGetUserQuery(storedUser?.id);
  const bankQuery = useGetUserBankAccountsQuery(storedUser?.id);

  useEffect(() => {
    if (profileQuery.data) setUser(profileQuery.data);
  }, [profileQuery.data, setUser]);

  useEffect(() => {
    if (profileQuery.error) {
      logApiError(profileQuery.error, {
        api: 'users/get',
        flow: 'profile',
        screen: 'account_details',
        action: 'load',
      });
    }
    if (bankQuery.error) {
      logApiError(bankQuery.error, {
        api: 'users/bank-accounts/list',
        flow: 'profile',
        screen: 'account_details',
        action: 'load',
      });
    }
  }, [bankQuery.error, profileQuery.error]);

  const runRetry = useCallback(async () => {
    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_RETRY);
    try {
      await Promise.all([profileQuery.refetch(), bankQuery.refetch()]);
    } catch (cause) {
      logApiError(cause, {
        api: 'profile/retry',
        flow: 'profile',
        screen: 'account_details',
        action: 'retry',
      });
    }
  }, [bankQuery, profileQuery]);
  const retry = useSubmitGuard(runRetry);

  const user = profileQuery.data ?? storedUser;
  const details = useMemo(
    () => [
      { label: 'Name', value: fullNameFromUser(user), icon: UserRound },
      {
        label: 'Mobile number',
        value: formatIndiaMobile(user?.mobile),
        icon: Phone,
      },
      {
        label: 'Email address',
        value: user?.email?.trim() || '—',
        icon: Mail,
      },
      {
        label: 'Birthday',
        value: formatDateOfBirth(user?.dateOfBirth),
        icon: CalendarDays,
      },
      {
        label: 'Gender',
        value: user?.gender?.trim() || '—',
        icon: VenusAndMars,
      },
      {
        label: 'Saving bank account',
        value: primarySavingsBankName(bankQuery.data),
        icon: Landmark,
        emphasized: true,
      },
    ],
    [bankQuery.data, user],
  );

  if (!storedUser?.id) {
    return (
      <Page contentClassName="justify-center">
        <FeedbackState
          actionLabel="Sign in"
          description="Sign in again to view your account details."
          title="Account details unavailable"
          onAction={() => router.replace(href(AppRoute.SignupVerifyMobile))}
        />
      </Page>
    );
  }

  if (profileQuery.isPending || bankQuery.isPending) {
    return (
      <Page contentClassName="gap-space-12">
        <CardSkeleton height={5} />
        <CardSkeleton height={22} />
      </Page>
    );
  }

  const failure = profileQuery.error ?? bankQuery.error;
  if (failure) {
    return (
      <Page contentClassName="justify-center">
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(failure)}
          loading={profileQuery.isRefetching || bankQuery.isRefetching}
          title="Couldn't load your account details"
          onAction={() => void retry()}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-space-24 pb-space-24">
      <PageHeader
        leftContent={
          <IconButton
            variant="back"
            onPress={() => router.replace(href(AppRoute.Profile))}
          />
        }
        pageName="Account Details"
      />

      <View className="w-full items-center">
        <ProfileAvatar initials={userDisplayInitials(user)} />
        <Text
          className={`mt-space-24 text-center font-helvetica-bold ${textStyleClassName(
            mobileTextStyles.h2,
            { colorClass: 'text-text-primary' },
          )}`}
        >
          {fullNameFromUser(user)}
        </Text>
      </View>

      <View className="w-full gap-space-12">
        <Text className="font-helvetica-bold text-lg text-text-primary">
          Basic info
        </Text>
        <View className="gap-space-8">
          {details.map((detail) => (
            <DetailCard key={detail.label} {...detail} />
          ))}
        </View>
      </View>
    </Page>
  );
}
