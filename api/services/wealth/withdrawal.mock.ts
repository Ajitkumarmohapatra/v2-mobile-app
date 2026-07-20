import type {
  MockWithdrawalFund,
  MockWithdrawalOtpPayload,
  MockWithdrawalOtpResponse,
  MockWithdrawalOverview,
  MockWithdrawalReceipt,
} from '../../types/wealth/withdrawal.mock.types';

export const MOCK_WITHDRAWAL_OTP = '123456';

export const MOCK_WITHDRAWAL_OVERVIEW: MockWithdrawalOverview = {
  totalWithdrawableAmount: 40_000,
  potentialGrowthImpactAmount: 12_640,
  linkedBank: {
    bankName: 'Axis Bank',
    accountLastFour: '1234',
  },
  funds: [
    {
      id: 'fund-a',
      folioNumbers: ['23137709', '23137710'],
      fundName: 'SnapGrowth Equity Fund',
      withdrawableAmount: 17_000,
      investedAmount: 15_000,
      currentMarketValue: 17_000,
      returnsAmount: 2_000,
      returnsPercentage: 13.33,
      exitLoadAmount: 0,
    },
    {
      id: 'fund-b',
      folioNumbers: ['54881204'],
      fundName: 'SnapGrowth Debt Fund',
      withdrawableAmount: 13_000,
      investedAmount: 12_000,
      currentMarketValue: 13_000,
      returnsAmount: 1_000,
      returnsPercentage: 8.33,
      exitLoadAmount: 0,
    },
    {
      id: 'fund-c',
      folioNumbers: ['88421670', '88421671'],
      fundName: 'SnapGrowth Gold Fund',
      withdrawableAmount: 10_000,
      investedAmount: 9_500,
      currentMarketValue: 10_000,
      returnsAmount: 500,
      returnsPercentage: 5.26,
      exitLoadAmount: 0,
    },
  ],
};

const OTP_DELAY_MS = 25;
const sessions = new Map<string, MockWithdrawalOtpPayload>();
let requestSequence = 0;

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, OTP_DELAY_MS));
}

function cloneOverview(): MockWithdrawalOverview {
  return {
    ...MOCK_WITHDRAWAL_OVERVIEW,
    linkedBank: { ...MOCK_WITHDRAWAL_OVERVIEW.linkedBank },
    funds: MOCK_WITHDRAWAL_OVERVIEW.funds.map((fund) => ({
      ...fund,
      folioNumbers: [...fund.folioNumbers],
    })),
  };
}

function selectedFunds(fundIds: readonly string[]): MockWithdrawalFund[] {
  const selected = new Set(fundIds);
  return MOCK_WITHDRAWAL_OVERVIEW.funds.filter((fund) => selected.has(fund.id));
}

function selectedWithdrawableAmount(funds: readonly MockWithdrawalFund[]) {
  return funds.reduce((sum, fund) => sum + fund.withdrawableAmount, 0);
}

function selectedFolioNumbers(funds: readonly MockWithdrawalFund[]) {
  return [...new Set(funds.flatMap((fund) => fund.folioNumbers))];
}

export async function getMockWithdrawalOverview(): Promise<MockWithdrawalOverview> {
  await delay();
  return cloneOverview();
}

export async function triggerMockWithdrawalOtp(
  payload: MockWithdrawalOtpPayload,
): Promise<MockWithdrawalOtpResponse> {
  await delay();
  const funds = selectedFunds(payload.fundIds);
  if (!funds.length) throw new Error('Select at least one mock fund');
  if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
    throw new Error('Enter an amount greater than ₹0.');
  }
  if (payload.amount > selectedWithdrawableAmount(funds)) {
    throw new Error('Mock withdrawal amount exceeds selected balance');
  }

  const expectedFolios = selectedFolioNumbers(funds);
  if (
    expectedFolios.length !== payload.folioNumbers.length ||
    expectedFolios.some((folio) => !payload.folioNumbers.includes(folio))
  ) {
    throw new Error('Mock folio numbers do not match selected funds');
  }

  requestSequence += 1;
  const requestId = `mock-withdrawal-${requestSequence}`;
  sessions.set(requestId, {
    ...payload,
    fundIds: [...payload.fundIds],
    folioNumbers: [...payload.folioNumbers],
    allocations: payload.allocations?.map((allocation) => ({
      ...allocation,
      folioNumbers: [...allocation.folioNumbers],
    })),
  });
  return { requestId, resendAfterSeconds: 30 };
}

export async function verifyMockWithdrawalOtp({
  requestId,
  otpCode,
}: {
  requestId: string;
  otpCode: string;
}): Promise<MockWithdrawalReceipt> {
  await delay();
  const session = sessions.get(requestId);
  if (!session) throw new Error('Mock withdrawal OTP session expired');
  if (otpCode !== MOCK_WITHDRAWAL_OTP) throw new Error('Invalid mock OTP');

  sessions.delete(requestId);
  return {
    transactionId: `MOCK-RED-${requestId.split('-').at(-1)}`,
    status: 'processing',
    requestedAmount: session.amount,
    fundsRemainingAmount: Math.max(
      0,
      MOCK_WITHDRAWAL_OVERVIEW.totalWithdrawableAmount - session.amount,
    ),
    fundIds: [...session.fundIds],
    folioNumbers: [...session.folioNumbers],
    linkedBank: { ...MOCK_WITHDRAWAL_OVERVIEW.linkedBank },
    initiatedDate: '20 Jul 2026',
    initiatedTime: '5:30 PM',
  };
}
