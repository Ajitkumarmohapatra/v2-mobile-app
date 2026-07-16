import { updateUserProductInterestApi } from '@/api/services/users.service';
import { useMutation } from '@tanstack/react-query';

/**
 * Persist the signup intent as the user's `productInterest`.
 * ⚠️ MOCKED until the backend user gains a `productInterest` field (see api/mocks/).
 */
export const useUpdateUserProductInterest = () => {
  return useMutation({
    mutationFn: ({
      userId,
      productInterest,
    }: {
      userId: string;
      productInterest: string;
    }) => updateUserProductInterestApi(userId, productInterest),
  });
};
