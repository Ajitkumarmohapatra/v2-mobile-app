import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useGetUserBankAccountsQuery,
  useGetUserQuery,
} from '@/api/queries/user/useUsersQueries';
import type { BankAccountResponseDto } from '@/api/types/user.types';
import {
  FeedbackState,
  IconButton,
  QueryRecoveryState,
} from '@/components/app/_shared';
import { DetailCard } from '@/components/app/profile/profile-ui';
import { UserAvatar } from '@/components/ui-v2/avatar';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { FAQPage } from '@/lib/faq';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import {
  formatDateOfBirth,
  formatIndiaMobile,
  fullNameFromUser,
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
  type LucideIcon,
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
  const { onBack } = useScreenBack(href(AppRoute.Profile));
  const user = profileQuery.data ?? storedUser;
  const profileReadUnavailable = isQueryUnavailable(profileQuery);
  const profileUnavailable =
    (user === undefined || user === null) && profileReadUnavailable;
  const bankUnavailable = isQueryUnavailable(bankQuery);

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
      await refetchUnavailableQueries([profileQuery, bankQuery]);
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

  const details = useMemo(() => {
    const rows: {
      label: string;
      value: string;
      icon: LucideIcon;
      emphasized?: boolean;
    }[] = [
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
    ];
    // `[]` is a truthful "no bank" answer. `undefined` is not, so an
    // unavailable bank read gets recovery instead of a fabricated dash row.
    if (bankQuery.data !== undefined) {
      rows.push({
        label: 'Saving bank account',
        value: primarySavingsBankName(bankQuery.data),
        icon: Landmark,
        emphasized: true,
      });
    }
    return rows;
  }, [bankQuery.data, user]);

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

  if (
    (!user && profileQuery.isPending) ||
    (bankQuery.data === undefined && bankQuery.isPending)
  ) {
    return (
      <Page contentClassName="gap-6">
        <CardSkeleton height={5} />
        <CardSkeleton height={22} />
      </Page>
    );
  }

  if (profileUnavailable) {
    return (
      <Page contentClassName="justify-center">
        <QueryRecoveryState
          error={profileQuery.error}
          retrying={profileQuery.isRefetching || bankQuery.isRefetching}
          title="Couldn't load your account details"
          onRetry={() => void retry()}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.PROFILE_ACCOUNT_DETAILS}
        leftContent={<IconButton variant="back" onPress={onBack} />}
        pageName="Account Details"
      />

      <View className="w-full items-center">
        <UserAvatar accessibilityLabel="Your avatar" size={80} />
        <Text
          className={`mt-6 text-center font-mulish-bold ${'font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary'}`}
        >
          {fullNameFromUser(user)}
        </Text>
      </View>

      <View className="w-full gap-3">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          Basic info
        </Text>
        <View className="gap-2">
          {details.map((detail) => (
            <DetailCard key={detail.label} {...detail} />
          ))}
        </View>
      </View>

      {profileReadUnavailable ? (
        <QueryRecoveryState
          error={profileQuery.error}
          retrying={profileQuery.isRefetching}
          title="Couldn't refresh your profile"
          onRetry={retry}
        />
      ) : null}

      {bankUnavailable ? (
        <QueryRecoveryState
          error={bankQuery.error}
          retrying={bankQuery.isRefetching}
          title="Couldn't load your bank account"
          onRetry={retry}
        />
      ) : null}
    </Page>
  );
}
