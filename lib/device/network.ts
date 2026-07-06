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
