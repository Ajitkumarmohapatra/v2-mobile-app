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
let unsubscribe: (() => void) | null = null;

export function startConnectivityWatch(): void {
  if (unsubscribe) return;
  unsubscribe = subscribeConnectivity((connected) => {
    connectedCache = connected;
  });
  void NetInfo.fetch()
    .then((state) => {
      connectedCache = Boolean(state.isConnected);
    })
    .catch(() => undefined);
}

export function stopConnectivityWatch(): void {
  unsubscribe?.();
  unsubscribe = null;
  connectedCache = null;
}

export function isKnownOffline(): boolean {
  return connectedCache === false;
}
