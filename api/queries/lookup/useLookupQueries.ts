import { lookupIfscApi, lookupPincodeApi } from '@/api/services/lookup.service';
import { useQuery } from '@tanstack/react-query';

export const LOOKUP_QUERY_KEYS = {
  ifsc: (ifsc: string) => ['lookup', 'ifsc', ifsc] as const,
  pincode: (pincode: string) => ['lookup', 'pincode', pincode] as const,
};

const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PINCODE_PATTERN = /^\d{6}$/;

export function useIfscLookupQuery(ifsc: string) {
  const enabled = IFSC_PATTERN.test(ifsc);
  return useQuery({
    queryKey: LOOKUP_QUERY_KEYS.ifsc(ifsc),
    queryFn: ({ signal }) => lookupIfscApi(ifsc, { signal }),
    enabled,
    retry: false,
    staleTime: 1000 * 60 * 60,
    refetchOnReconnect: true,
  });
}

export function usePincodeLookupQuery(pincode: string) {
  const enabled = PINCODE_PATTERN.test(pincode);
  return useQuery({
    queryKey: LOOKUP_QUERY_KEYS.pincode(pincode),
    queryFn: ({ signal }) => lookupPincodeApi(pincode, { signal }),
    enabled,
    retry: false,
    staleTime: 1000 * 60 * 60,
    refetchOnReconnect: true,
  });
}
