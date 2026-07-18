import { getPanLinkedAccountApi } from '@/api/services/users.service';
import { useMutation } from '@tanstack/react-query';

/**
 * Resolve the masked mobile of the account that already verified a PAN.
 * Called on demand, only after `POST /users/pan/verify` reports a duplicate.
 * ⚠️ MOCKED until the backend exposes it (see api/mocks/).
 */
export const usePanLinkedAccount = () => {
  return useMutation({
    mutationFn: (panNumber: string) => getPanLinkedAccountApi(panNumber),
  });
};
