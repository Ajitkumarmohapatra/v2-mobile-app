import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

/** Connectivity helpers built on @react-native-community/netinfo. */

export async function isConnected(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return Boolean(state.isConnected);
}

export function subscribeConnectivity(
  listener: (connected: boolean) => void,
): () => void {
  return NetInfo.addEventListener((state: NetInfoState) => {
    listener(Boolean(state.isConnected));
  });
}

let connectedCache: boolean | null = null;
let networkTypeCache = 'unknown';
let ipAddressCache: string | null = null;
let unsubscribe: (() => void) | null = null;

function cacheState(state: NetInfoState): void {
  connectedCache = Boolean(state.isConnected);
  networkTypeCache = state.type ?? 'unknown';
  ipAddressCache =
    (state.details as { ipAddress?: string | null } | null)?.ipAddress ?? null;
}

export function startConnectivityWatch(): void {
  if (unsubscribe) return;
  unsubscribe = NetInfo.addEventListener(cacheState);
  void NetInfo.fetch()
    .then(cacheState)
    .catch(() => undefined);
}

export function stopConnectivityWatch(): void {
  unsubscribe?.();
  unsubscribe = null;
  connectedCache = null;
  networkTypeCache = 'unknown';
  ipAddressCache = null;
}

/** Last-known device IP, cached by `startConnectivityWatch`; null if unknown. */
export function getDeviceIpAddress(): string | null {
  return ipAddressCache;
}

/**
 * Last-known connection type — `wifi | cellular | none | unknown`. Read
 * synchronously by the analytics facade, which cannot await a NetInfo fetch on
 * every event, so it reflects the cached value from `startConnectivityWatch`.
 */
export function getNetworkType(): string {
  return networkTypeCache;
}

export function isKnownOffline(): boolean {
  return connectedCache === false;
}
