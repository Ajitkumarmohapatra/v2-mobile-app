import legacyStorage from '@/store/persistence';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

const SECURE_STORE_OPTIONS = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

type AuthOtpRequestState = {
  requestId: string | null;
  identifier: string | null;
  channel: 'email' | 'mobile' | null;
  referralCode: string | null;
  /** Epoch ms of the OTP request; absent on snapshots written before it existed. */
  requestedAt?: number | null;
};

type PersistedAuthState = {
  token?: string | null;
  refreshToken?: string | null;
  otpRequest?: AuthOtpRequestState | null;
};

type PersistedAuthStorageValue = {
  state?: PersistedAuthState;
  version?: number;
};

let legacyMigrationAttempted = false;

const isWeb = Platform.OS === 'web';

const readLocalStorage = (name: string): string | null => {
  if (typeof window === 'undefined') return null;

  try {
    return window.localStorage.getItem(name);
  } catch (error) {
    console.error(
      `Failed to read auth storage from localStorage (${name}):`,
      error,
    );
    return null;
  }
};

const writeLocalStorage = (name: string, value: string): void => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(name, value);
  } catch (error) {
    console.error(
      `Failed to write auth storage to localStorage (${name}):`,
      error,
    );
  }
};

const removeLocalStorage = (name: string): void => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(name);
  } catch (error) {
    console.error(
      `Failed to remove auth storage from localStorage (${name}):`,
      error,
    );
  }
};

const migrateLegacyAuthStorage = async (
  name: string,
): Promise<string | null> => {
  if (isWeb || legacyMigrationAttempted) return null;

  legacyMigrationAttempted = true;

  const legacyValue = await legacyStorage.getItem(name);
  if (!legacyValue) return null;

  try {
    await SecureStore.setItemAsync(name, legacyValue, SECURE_STORE_OPTIONS);
  } catch (error) {
    console.error(
      `Failed to migrate auth storage to SecureStore (${name}):`,
      error,
    );
  } finally {
    await legacyStorage.removeItem(name);
  }

  return legacyValue;
};

const removeLegacyAuthStorage = async (name: string): Promise<void> => {
  await legacyStorage.removeItem(name);
};

const authSecureStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (isWeb) {
      return readLocalStorage(name);
    }

    try {
      const value = await SecureStore.getItemAsync(name, SECURE_STORE_OPTIONS);
      if (value) return value;

      return await migrateLegacyAuthStorage(name);
    } catch (error) {
      console.error(
        `Failed to read auth storage from SecureStore (${name}):`,
        error,
      );
      return null;
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (isWeb) {
      writeLocalStorage(name, value);
      return;
    }

    try {
      await SecureStore.setItemAsync(name, value, SECURE_STORE_OPTIONS);
    } catch (error) {
      console.error(
        `Failed to write auth storage to SecureStore (${name}):`,
        error,
      );
    } finally {
      await removeLegacyAuthStorage(name);
    }
  },
  removeItem: async (name: string): Promise<void> => {
    if (isWeb) {
      removeLocalStorage(name);
      return;
    }

    try {
      const clearedValue: PersistedAuthStorageValue = {
        state: {
          token: null,
          refreshToken: null,
          otpRequest: {
            requestId: null,
            identifier: null,
            channel: null,
            referralCode: null,
            requestedAt: null,
          },
        },
      };

      await SecureStore.setItemAsync(
        name,
        JSON.stringify(clearedValue),
        SECURE_STORE_OPTIONS,
      );
    } catch (error) {
      console.error(
        `Failed to clear auth storage in SecureStore (${name}):`,
        error,
      );
    } finally {
      await legacyStorage.removeItem(name);
    }
  },
};

export default authSecureStorage;
