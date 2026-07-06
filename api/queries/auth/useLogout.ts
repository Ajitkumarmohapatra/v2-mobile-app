import { AuthError } from '@/api/client';
import { logoutApi } from '@/api/services/auth';
import { useAuthRequiredStore, useAuthStore } from '@/store/auth';
import { useMutation } from '@tanstack/react-query';
import { useCallback } from 'react';

export const useLogout = () => {
  const logout = useAuthStore((state) => state.logout);
  const setShowAuthDrawer = useAuthRequiredStore(
    (state) => state.setShowAuthDrawer,
  );
  const { mutateAsync, ...mutation } = useMutation({
    mutationFn: logoutApi,
  });

  const clearSession = useCallback(() => {
    setShowAuthDrawer(false);
    logout();
  }, [logout, setShowAuthDrawer]);

  const logoutAsync = useCallback(async () => {
    try {
      await mutateAsync();
    } catch (error) {
      if (!(error instanceof AuthError)) {
        throw error;
      }
    }

    clearSession();
  }, [clearSession, mutateAsync]);

  return {
    ...mutation,
    logoutAsync,
  };
};
