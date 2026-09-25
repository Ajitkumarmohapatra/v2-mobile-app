import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useLogout } from '@/api/queries/auth/useLogout';
import { useGetUserQuery } from '@/api/queries/user/useUsersQueries';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import {
  ProfileRow,
  ProfileSection,
  RegulatoryFooter,
  TogglePill,
} from '@/components/app/profile/profile-ui';
import { UserAvatar } from '@/components/ui-v2/avatar';
import { Button } from '@/components/ui-v2/button';
import { Dialog } from '@/components/ui-v2/dialog';
import { Drawer } from '@/components/ui-v2/drawer';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { getAppVersion } from '@/config/env';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import {
  getLocationPermissionStatus,
  hasLocationPermission,
  requestLocationPermission,
} from '@/lib/device';
import { errorCopy } from '@/lib/errors';
import {
  getNotificationPermissionStatus,
  hasNotificationsPermission,
  requestNotificationsPermission,
} from '@/lib/notifications';
import { logApiError } from '@/lib/observability';
import { AppRoute, helpCenterRoute, href } from '@/lib/routes';
import { formatIndiaMobile, fullNameFromUser } from '@/lib/user-display';
import { cn } from '@/lib/utils';
import {
  useThemeStore,
  type ThemePreference,
} from '@/store/theme/useThemeStore';
import { useUserStore } from '@/store/user/useUsersStore';
import { router, useFocusEffect } from 'expo-router';
import {
  Bell,
  Check,
  FileText,
  LogOut,
  MapPin,
  MessageCircleQuestionMark,
  Monitor,
  MoonStar,
  Smartphone,
  Sun,
  UserRound,
  UserRoundPlus,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'System Default',
  dark: 'Dark',
  light: 'Light',
};

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    value: 'system',
    label: 'System Default',
    description: 'Use your device appearance setting.',
    icon: Monitor,
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Always use the dark BlinkMoney palette.',
    icon: MoonStar,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Always use the light BlinkMoney palette.',
    icon: Sun,
  },
];

export default function ProfileScreen() {
  return (
    <ErrorBoundary flow="profile" screen="main">
      <ProfileFlow />
    </ErrorBoundary>
  );
}

function ProfileFlow() {
  const user = useUserStore((state) => state.user);
  const setUser = useUserStore((state) => state.setUser);
  const profileQuery = useGetUserQuery(user?.id);
  const { isPending: isLoggingOut, logoutAsync } = useLogout();
  const themePreference = useThemeStore((state) => state.themePreference);
  const setThemePreference = useThemeStore((state) => state.setThemePreference);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [updatingNotifications, setUpdatingNotifications] = useState(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const { onBack } = useScreenBack(href(AppRoute.Home));

  useEffect(() => {
    if (profileQuery.data) setUser(profileQuery.data);
  }, [profileQuery.data, setUser]);

  useEffect(() => {
    if (!profileQuery.error) return;
    logApiError(profileQuery.error, {
      api: 'users/get',
      flow: 'profile',
      screen: 'main',
      action: 'refresh',
    });
  }, [profileQuery.error]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void Promise.allSettled([
        hasNotificationsPermission(),
        hasLocationPermission(),
      ]).then(([notifications, location]) => {
        if (cancelled) return;
        if (notifications.status === 'fulfilled') {
          setNotificationsEnabled(notifications.value);
        } else {
          logApiError(notifications.reason, {
            api: 'device/notifications/permission',
            flow: 'profile',
            screen: 'main',
            action: 'read',
          });
        }
        if (location.status === 'fulfilled') {
          setLocationEnabled(location.value);
        } else {
          logApiError(location.reason, {
            api: 'device/location/permission',
            flow: 'profile',
            screen: 'main',
            action: 'read',
          });
        }
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const runNotificationSetting = useCallback(async () => {
    setSettingsError(null);
    setUpdatingNotifications(true);
    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_NOTIFICATION_SETTING_OPENED);
    try {
      const status = await getNotificationPermissionStatus();
      if ((status.granted || !status.canAskAgain) && Platform.OS !== 'web') {
        await Linking.openSettings();
        setNotificationsEnabled(status.granted);
      } else {
        const result = await requestNotificationsPermission();
        setNotificationsEnabled(result.granted);
      }
    } catch (cause) {
      logApiError(cause, {
        api: 'device/notifications/permission',
        flow: 'profile',
        screen: 'main',
        action: 'update',
      });
      setSettingsError(errorCopy(cause));
    } finally {
      setUpdatingNotifications(false);
    }
  }, []);
  const updateNotificationSetting = useSubmitGuard(runNotificationSetting);

  const runLocationSetting = useCallback(async () => {
    setSettingsError(null);
    setUpdatingLocation(true);
    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_LOCATION_SETTING_OPENED);
    try {
      const status = await getLocationPermissionStatus();
      if ((status.granted || !status.canAskAgain) && Platform.OS !== 'web') {
        await Linking.openSettings();
        setLocationEnabled(status.granted);
      } else {
        const result = await requestLocationPermission();
        setLocationEnabled(result.granted);
      }
    } catch (cause) {
      logApiError(cause, {
        api: 'device/location/permission',
        flow: 'profile',
        screen: 'main',
        action: 'update',
      });
      setSettingsError(errorCopy(cause));
    } finally {
      setUpdatingLocation(false);
    }
  }, []);
  const updateLocationSetting = useSubmitGuard(runLocationSetting);

  const runLogout = useCallback(async () => {
    setLogoutError(null);
    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_LOGOUT_CONFIRMED);
    try {
      await logoutAsync();
      setLogoutOpen(false);
      router.replace(href(AppRoute.SignupVerifyMobile));
    } catch (cause) {
      logApiError(cause, {
        api: 'auth/logout',
        flow: 'profile',
        screen: 'main',
        action: 'logout',
      });
      setLogoutError(
        errorCopy(cause, {
          fallback: 'Could not log out right now. Please try again.',
        }),
      );
    }
  }, [logoutAsync]);
  const confirmLogout = useSubmitGuard(runLogout);

  const displayedUser = profileQuery.data ?? user;
  if (!displayedUser) {
    return (
      <Page contentClassName="justify-center">
        <FeedbackState
          actionLabel="Sign in"
          description="Sign in again to view your profile."
          title="Your profile isn't available"
          onAction={() => router.replace(href(AppRoute.SignupVerifyMobile))}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        leftContent={<IconButton variant="back" onPress={onBack} />}
        pageName="Profile"
        rightContent={
          <Pressable
            accessibilityLabel="Log out"
            accessibilityRole="button"
            className="size-10 items-center justify-center rounded-full border border-border bg-bg-card"
            onPress={() => {
              logEvent(ANALYTICS_EVENT_NAMES.PROFILE_LOGOUT_OPENED);
              setLogoutError(null);
              setLogoutOpen(true);
            }}
          >
            <NativeWindLucideIcon
              className="text-semantic-error"
              icon={LogOut}
              size={21}
            />
          </Pressable>
        }
      />

      <View className="w-full items-center">
        <UserAvatar accessibilityLabel="Your avatar" size={80} />
        <Text
          className={cn(
            'mt-6 text-center font-mulish-bold',
            'font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary',
          )}
        >
          {fullNameFromUser(displayedUser)}
        </Text>
        <Text
          className={cn(
            'mt-2 text-center',
            'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary',
          )}
        >
          {formatIndiaMobile(displayedUser.mobile)}
        </Text>
      </View>

      <ProfileSection title="General">
        <ProfileRow
          icon={UserRound}
          label="Account details"
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.PROFILE_ACCOUNT_DETAILS_OPENED);
            router.push(href(AppRoute.ProfileUserDetails));
          }}
        />
        <ProfileRow
          icon={UserRoundPlus}
          label="Nominees"
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.PROFILE_NOMINEE_OPENED);
            router.push(href(AppRoute.ProfileNominee));
          }}
        />
      </ProfileSection>

      <ProfileSection title="Settings">
        <ProfileRow
          icon={Bell}
          label="Push notifications"
          loading={updatingNotifications}
          rightContent={<TogglePill enabled={notificationsEnabled} />}
          showArrow={false}
          onPress={() => void updateNotificationSetting()}
        />
        <ProfileRow
          icon={MapPin}
          label="Location access"
          loading={updatingLocation}
          rightContent={<TogglePill enabled={locationEnabled} />}
          showArrow={false}
          onPress={() => void updateLocationSetting()}
        />
        <ProfileRow
          icon={MoonStar}
          label="Theme"
          value={THEME_LABELS[themePreference]}
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.PROFILE_THEME_OPENED);
            setThemeOpen(true);
          }}
        />
        {settingsError ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
            {settingsError}
          </Text>
        ) : null}
      </ProfileSection>

      <ProfileSection title="Help">
        <ProfileRow
          icon={MessageCircleQuestionMark}
          label="Support and FAQ's"
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.PROFILE_HELP_OPENED);
            router.push(helpCenterRoute(href(AppRoute.Profile)));
          }}
        />
      </ProfileSection>

      <ProfileSection title="About">
        <ProfileRow
          icon={Zap}
          label="About us"
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.PROFILE_ABOUT_OPENED);
            router.push(href(AppRoute.ProfileAbout));
          }}
        />
        <ProfileRow
          icon={FileText}
          label="Terms of service"
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.PROFILE_TERMS_OPENED);
            router.push(href(AppRoute.ProfileTerms));
          }}
        />
        <ProfileRow
          icon={Smartphone}
          label={`App version ${getAppVersion()}`}
          showArrow={false}
        />
      </ProfileSection>

      <RegulatoryFooter />

      <Drawer open={themeOpen} onClose={() => setThemeOpen(false)}>
        <View className="gap-4 pb-2">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Theme
          </Text>
          <View accessibilityRole="radiogroup" className="gap-2">
            {THEME_OPTIONS.map((option) => {
              const selected = option.value === themePreference;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  className={cn(
                    'w-full flex-row items-center gap-3  rounded-xl  border p-4',
                    selected
                      ? 'border-brand-accent bg-bg-icon-bg'
                      : 'border-border bg-bg-card',
                  )}
                  onPress={() => {
                    setThemePreference(option.value);
                    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_THEME_CHANGED);
                    setThemeOpen(false);
                  }}
                >
                  <View className="size-10 items-center justify-center rounded-full border border-border bg-bg-page">
                    <NativeWindLucideIcon
                      className="text-text-primary"
                      icon={option.icon}
                      size={18}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                      {option.label}
                    </Text>
                    <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                      {option.description}
                    </Text>
                  </View>
                  {selected ? (
                    <NativeWindLucideIcon
                      className="text-brand-secondary"
                      icon={Check}
                      size={20}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Drawer>

      <Dialog
        dismissable={!isLoggingOut}
        open={logoutOpen}
        onClose={() => {
          if (!isLoggingOut) setLogoutOpen(false);
        }}
      >
        <View className="gap-4">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Log out now?
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            This ends your active BlinkMoney session on this device. You can
            sign back in again whenever you need.
          </Text>
          {logoutError ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {logoutError}
            </Text>
          ) : null}
          <View className="flex-row gap-2">
            <Button
              className="flex-1"
              status={isLoggingOut ? 'disabled' : 'default'}
              variant="secondary"
              onPress={() => setLogoutOpen(false)}
            >
              Stay signed in
            </Button>
            <Button
              className="flex-1"
              status={isLoggingOut ? 'loading' : 'default'}
              onPress={() => void confirmLogout()}
            >
              Log out
            </Button>
          </View>
        </View>
      </Dialog>
    </Page>
  );
}
