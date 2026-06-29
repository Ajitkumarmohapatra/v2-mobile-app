import JailMonkey from 'jail-monkey';
import { isWeb } from '@/config/env';

export interface DeviceIntegrity {
  isCompromised: boolean;
  isJailBroken: boolean;
  hookDetected: boolean;
  canMockLocation: boolean;
}

/**
 * Root / jailbreak / hooking detection via jail-monkey.
 * Returns a safe "clean" result on web.
 */
export function detectDeviceIntegrity(): DeviceIntegrity {
  if (isWeb) {
    return {
      isCompromised: false,
      isJailBroken: false,
      hookDetected: false,
      canMockLocation: false,
    };
  }

  const isJailBroken = JailMonkey.isJailBroken();
  const hookDetected = JailMonkey.hookDetected();
  const canMockLocation = JailMonkey.canMockLocation();

  return {
    isJailBroken,
    hookDetected,
    canMockLocation,
    isCompromised: isJailBroken || hookDetected,
  };
}
