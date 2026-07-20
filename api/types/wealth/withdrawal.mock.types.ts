export interface MockWithdrawalFund {
  id: string;
  folioNumbers: string[];
  fundName: string;
  withdrawableAmount: number;
  investedAmount: number;
  currentMarketValue: number;
  returnsAmount: number;
  returnsPercentage: number;
  exitLoadAmount: number;
}

export interface MockWithdrawalAllocation {
  fundId: string;
  folioNumbers: string[];
  amount: number;
}

export interface MockWithdrawalOverview {
  totalWithdrawableAmount: number;
  potentialGrowthImpactAmount: number;
  funds: MockWithdrawalFund[];
  linkedBank: {
    bankName: string;
    accountLastFour: string;
  };
}

export interface MockWithdrawalOtpPayload {
  fundIds: string[];
  folioNumbers: string[];
  amount: number;
  allocations?: MockWithdrawalAllocation[];
}

export interface MockWithdrawalOtpResponse {
  requestId: string;
  resendAfterSeconds: number;
}

export interface MockWithdrawalReceipt {
  transactionId: string;
  status: 'processing';
  requestedAmount: number;
  fundsRemainingAmount: number;
  fundIds: string[];
  folioNumbers: string[];
  linkedBank: MockWithdrawalOverview['linkedBank'];
  initiatedDate: string;
  initiatedTime: string;
}
