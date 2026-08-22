import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchStatus = vi.fn();

// The real module pulls in analytics and the whole Expo runtime. Only the
// query shape matters here, and it is the one thing this helper reuses.
vi.mock('@/api/queries/wealth/useWealthQueries', () => ({
  kycStatusQueryOptions: () => ({
    queryKey: ['wealth', 'kyc-status'],
    queryFn: () => fetchStatus(),
    staleTime: 0,
  }),
}));

vi.mock('@/api/queries/wealth/wealth-query-keys', () => ({
  WEALTH_QUERY_KEYS: { kycStatus: ['wealth', 'kyc-status'] },
}));

const { recheckKycStatus } = await import('./kyc-status-recheck');

function client() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
}

const status = (value: string, completedSteps: string[] = []) => ({
  status: value,
  requirements: [],
  completedSteps,
});

describe('recheckKycStatus', () => {
  beforeEach(() => {
    fetchStatus.mockReset();
    vi.useRealTimers();
  });

  it('asks once when the backend already has the answer', async () => {
    fetchStatus.mockResolvedValue(status('submitted', ['DIGILOCKER_REDIRECT']));

    const last = await recheckKycStatus({
      queryClient: client(),
      journeyCompleted: true,
    });

    expect(last?.status).toBe('submitted');
    expect(fetchStatus).toHaveBeenCalledTimes(1);
  });

  it('waits out the gap between the two callbacks core-server writes', async () => {
    // Identity callback has landed (`esign_required`) but the e-sign callback's
    // `submitted` has not caught up yet. Answering on the first read is what
    // sent finished users back around the loop.
    fetchStatus
      .mockResolvedValueOnce(status('esign_required', ['DIGILOCKER_REDIRECT']))
      .mockResolvedValueOnce(status('submitted', ['DIGILOCKER_REDIRECT']));

    const last = await recheckKycStatus({
      queryClient: client(),
      journeyCompleted: true,
      gapMs: 0,
    });

    expect(last?.status).toBe('submitted');
    expect(fetchStatus).toHaveBeenCalledTimes(2);
  });

  it('stops at e-sign when the user backed out before signing', async () => {
    fetchStatus.mockResolvedValue(
      status('esign_required', ['DIGILOCKER_REDIRECT']),
    );

    const last = await recheckKycStatus({
      queryClient: client(),
      journeyCompleted: false,
      gapMs: 0,
    });

    expect(last?.status).toBe('esign_required');
    expect(fetchStatus).toHaveBeenCalledTimes(1);
  });

  it('stays inside its rate-limit budget when nothing settles', async () => {
    // `GET /wealth/kyc/status` is capped at 20/min and the screen's own watch
    // spends the rest of that minute. A re-check that kept asking would turn a
    // wait into a 429.
    fetchStatus.mockResolvedValue(status('pending', ['DIGILOCKER_REDIRECT']));

    const last = await recheckKycStatus({
      queryClient: client(),
      journeyCompleted: true,
      gapMs: 0,
    });

    expect(last?.status).toBe('pending');
    expect(fetchStatus).toHaveBeenCalledTimes(4);
  });

  it('gives up rather than throwing when every read fails', async () => {
    fetchStatus.mockRejectedValue(new Error('offline'));

    const last = await recheckKycStatus({
      queryClient: client(),
      journeyCompleted: true,
      gapMs: 0,
    });

    expect(last).toBeNull();
    expect(fetchStatus).toHaveBeenCalledTimes(4);
  });
});
