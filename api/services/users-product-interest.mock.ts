/**
 * MOCK for persisting a user's `productInterest` (signup intent).
 *
 * ⚠️ The real endpoint `POST /api/v1/users/:id` (updateUserApi) EXISTS, but the
 * backend user has NO `productInterest` field (absent from CreateUserDto and the
 * user entity), so the value cannot be persisted yet. This mock lets the intent
 * flow proceed; flip `USE_MOCK` in users.service.ts once the field is added.
 * See api/mocks/user-product-interest.post.md.
 */

export interface UserProductInterestResult {
  id: string;
  productInterest: string;
}

const NETWORK_DELAY_MS = 250;

export function updateUserProductInterestMock(
  userId: string,
  productInterest: string,
): Promise<UserProductInterestResult> {
  return new Promise((resolve) =>
    setTimeout(
      () => resolve({ id: userId, productInterest }),
      NETWORK_DELAY_MS,
    ),
  );
}
