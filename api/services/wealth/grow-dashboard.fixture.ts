import type { GenericAbortSignal } from 'axios';
import fixtures from './grow-dashboard.fixtures.json';
import fundFixtures from './grow-dashboard.fund.fixtures.json';

export interface GrowFixtureSelector {
  scenario: number;
  day: number;
}

interface GrowFixtureOrder {
  id: string;
  fundId: string;
  isin: string;
  fundName: string;
  status: string;
  sipAmount: number;
  frequency: string;
  systematic: boolean;
  createdAt: string;
  goal: string | null;
  investedAmount: number | null;
  currentValue: number | null;
  startDate: string | null;
  nextInstallmentDate: string | null;
  earliestExpectedAllotmentAt?: string | null;
}

export interface GrowFixture {
  scenario: number;
  day: number;
  orders: GrowFixtureOrder[];
  transactions: unknown[];
  summary: unknown;
}

const NETWORK_DELAY_MS = 350;
const PLACEHOLDER_FUND_ID = 'fixture-fund';
const PLACEHOLDER_ISIN = 'fixture-shared-scheme';

export function parseGrowFixtureSelector(
  raw: string | undefined,
): GrowFixtureSelector | null {
  const match = /^\s*(\d+)\s*:\s*(\d+)\s*$/.exec(raw ?? '');
  if (!match) return null;
  return { scenario: Number(match[1]), day: Number(match[2]) };
}

function rekeyOrder(order: GrowFixtureOrder): GrowFixtureOrder {
  return {
    ...order,
    fundId:
      order.fundId === PLACEHOLDER_FUND_ID
        ? fundFixtures.fund.fundId
        : order.fundId,
    isin: order.isin === PLACEHOLDER_ISIN ? fundFixtures.fund.isin : order.isin,
  };
}

function resolveGrowFixture(): GrowFixture | null {
  if (!__DEV__) return null;
  const raw = process.env.EXPO_PUBLIC_GROW_FIXTURE;
  if (!raw) return null;
  const selector = parseGrowFixtureSelector(raw);
  const fixture =
    selector &&
    (fixtures.fixtures as GrowFixture[]).find(
      (item) =>
        item.scenario === selector.scenario && item.day === selector.day,
    );
  if (!fixture) {
    console.warn(
      `[grow-fixture] EXPO_PUBLIC_GROW_FIXTURE="${raw}" matches no scenario:day; using the network.`,
    );
    return null;
  }
  console.warn(
    `[grow-fixture] Dashboard is simulating scenario ${fixture.scenario} day ${fixture.day}.`,
  );
  return { ...fixture, orders: fixture.orders.map(rekeyOrder) };
}

const ACTIVE_FIXTURE = resolveGrowFixture();

export function getGrowFixture(): GrowFixture | null {
  return ACTIVE_FIXTURE;
}

export function growFixtureFunds(): unknown[] {
  return [fundFixtures.fund];
}

export function growFixtureFundInDepth(isin: string): unknown | null {
  return isin.toUpperCase() === fundFixtures.inDepth.isin.toUpperCase()
    ? fundFixtures.inDepth
    : null;
}

export function growFixtureOrderDetails(
  fixture: GrowFixture,
  investmentOrderId: string,
): unknown | null {
  const order = fixture.orders.find((item) => item.id === investmentOrderId);
  if (!order) return null;
  return {
    sipId: order.id,
    fundId: order.fundId,
    isin: order.isin,
    fundName: order.fundName,
    startDate: order.startDate,
    amount: order.sipAmount,
    frequency: order.systematic ? order.frequency : null,
    systematic: order.systematic,
    nextInstallmentDate: order.nextInstallmentDate,
    unitsAllocationDate:
      order.earliestExpectedAllotmentAt?.slice(0, 10) ?? null,
    status: order.status,
    bankId: null,
    goal: order.goal,
    investedAmount: order.investedAmount,
    currentValue: order.currentValue,
  };
}

export function growFixtureMandateStatus(
  fixture: GrowFixture,
  investmentOrderId: string,
): unknown | null {
  const order = fixture.orders.find((item) => item.id === investmentOrderId);
  if (!order || !order.systematic || order.status !== 'order_placed')
    return null;
  return {
    status: 'APPROVED',
    createdAt: order.createdAt,
    failureReason: null,
  };
}

export function growFixtureHoldings(fixture: GrowFixture): unknown {
  const byIsin = new Map<
    string,
    { investedAmount: number; currentMarketValue: number }
  >();
  for (const order of fixture.orders) {
    if (order.investedAmount === null || order.currentValue === null) continue;
    const row = byIsin.get(order.isin) ?? {
      investedAmount: 0,
      currentMarketValue: 0,
    };
    row.investedAmount += order.investedAmount;
    row.currentMarketValue += order.currentValue;
    byIsin.set(order.isin, row);
  }
  const asOn = new Date().toISOString().slice(0, 10);
  const holdings = Array.from(byIsin, ([isin, row]) => ({
    isin,
    schemeName:
      isin === fundFixtures.fund.isin
        ? fundFixtures.fund.schemeName
        : 'Example fund',
    ...row,
    asOn,
  }));
  return {
    holdings,
    totalInvestedAmount: holdings.reduce((s, h) => s + h.investedAmount, 0),
    totalCurrentMarketValue: holdings.reduce(
      (s, h) => s + h.currentMarketValue,
      0,
    ),
  };
}

export function growFixtureResponse<T>(
  value: T,
  signal?: GenericAbortSignal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const rejectAborted = () => {
      clearTimeout(timer);
      const error = new Error('Request canceled');
      error.name = 'AbortError';
      reject(error);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', rejectAborted);
      resolve(value);
    }, NETWORK_DELAY_MS);
    if (signal?.aborted) {
      rejectAborted();
      return;
    }
    signal?.addEventListener?.('abort', rejectAborted, { once: true });
  });
}
