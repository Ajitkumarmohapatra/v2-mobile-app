export interface InvestmentMoney {
  investedValue: number | null;
  currentValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
}

function finiteAmount(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function resolveInvestmentMoney(
  investedAmount: number | null | undefined,
  currentValue: number | null | undefined,
): InvestmentMoney {
  const investedValue = finiteAmount(investedAmount);
  const resolvedCurrentValue = finiteAmount(currentValue);

  if (investedValue == null || resolvedCurrentValue == null) {
    return {
      investedValue,
      currentValue: resolvedCurrentValue,
      gainAmount: null,
      gainPercentage: null,
    };
  }

  const gainAmount = resolvedCurrentValue - investedValue;

  return {
    investedValue,
    currentValue: resolvedCurrentValue,
    gainAmount,
    gainPercentage:
      investedValue > 0 ? (gainAmount / investedValue) * 100 : null,
  };
}
