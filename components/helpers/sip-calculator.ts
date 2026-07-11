export interface SipCalculationParams {
  monthlyInvestment: number; // P
  annualReturnRate: number; // in %, e.g. 12
  durationInMonths: number; // n
}

export interface SipCalculationResult {
  investedAmount: number;
  maturityAmount: number;
  returnsGained: number;
}

/**
 * SIP calculator based on standard formula
 */
export function calculateSipReturns(
  params: SipCalculationParams,
): SipCalculationResult {
  const { monthlyInvestment, annualReturnRate, durationInMonths } = params;

  const P = monthlyInvestment;
  const n = durationInMonths;
  const i = annualReturnRate / 100 / 12; // monthly interest rate

  const maturityAmount = P * (((Math.pow(1 + i, n) - 1) / i) * (1 + i));

  const investedAmount = P * n;
  const returnsGained = maturityAmount - investedAmount;

  return {
    investedAmount: Math.round(investedAmount),
    maturityAmount: Math.round(maturityAmount),
    returnsGained: Math.round(returnsGained),
  };
}
