import type { LoginUserDto } from '@/api/types/auth.types';
import type { InvestmentOrderListResponse } from '@/api/types/wealth';

export type OrderListReadOutcome = 'not_read' | 'empty' | 'nonempty' | 'error';

type WelcomeStoryLoginUser = Pick<
  LoginUserDto,
  'firstName' | 'middleName' | 'lastName' | 'email' | 'status'
>;

interface WelcomeStoryEligibility {
  loginUser: WelcomeStoryLoginUser | null | undefined;
  fetchedProfilePanVerified: boolean | undefined;
  orderListReadOutcome: OrderListReadOutcome;
}

const INITIATED_USER_STATUS = 'initiated';
const hasText = (text: string | null | undefined): boolean =>
  Boolean(text?.trim());

export function resolveOrderListReadOutcome(
  response: Pick<InvestmentOrderListResponse, 'data'>,
): OrderListReadOutcome {
  return response.data.length === 0 ? 'empty' : 'nonempty';
}

export function shouldShowWelcomeStory({
  loginUser,
  fetchedProfilePanVerified,
  orderListReadOutcome,
}: WelcomeStoryEligibility): boolean {
  if (!loginUser) return false;
  if (fetchedProfilePanVerified !== false) return false;
  if (orderListReadOutcome !== 'empty' && orderListReadOutcome !== 'error') {
    return false;
  }

  const hasName = [
    loginUser.firstName,
    loginUser.middleName,
    loginUser.lastName,
  ].some(hasText);
  const hasEmail = hasText(loginUser.email);
  const status = String(loginUser.status).trim().toLowerCase();

  return !hasName && !hasEmail && status === INITIATED_USER_STATUS;
}
