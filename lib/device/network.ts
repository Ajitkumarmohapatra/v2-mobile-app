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
let unsubscribe: (() => void) | null = null;

export function startConnectivityWatch(): void {
  if (unsubscribe) return;
  const subscription = NetInfo.addEventListener((state: NetInfoState) => {
    connectedCache = Boolean(state.isConnected);
    networkTypeCache = state.type ?? 'unknown';
  });
  unsubscribe = subscription;
  void NetInfo.fetch()
    .then((state) => {
      connectedCache = Boolean(state.isConnected);
      networkTypeCache = state.type ?? 'unknown';
    })
    .catch(() => undefined);
}

export function stopConnectivityWatch(): void {
  unsubscribe?.();
  unsubscribe = null;
  connectedCache = null;
  networkTypeCache = 'unknown';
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
