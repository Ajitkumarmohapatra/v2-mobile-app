import * as Device from 'expo-device';
import { Platform } from 'react-native';

/**
 * Hardware device name in strict `Company + Model` form
 * (e.g. "Apple iPhone 14 Pro", "Samsung Galaxy S23").
 *
 * Sourced only from hardware identifiers (`expo-device`). NEVER returns the
 * user-set device name (e.g. "John's iPhone"); that value is intentionally not
 * read anywhere here.
 */

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function getHardwareDeviceName(): string {
  // iOS: brand/manufacturer = "Apple". Android: manufacturer = "Samsung",
  // "Google", etc. Prefer manufacturer; fall back to brand.
  const companyRaw =
    (Platform.OS === 'ios' ? Device.brand : Device.manufacturer) ||
    Device.manufacturer ||
    Device.brand ||
    '';
  const company = capitalize(companyRaw.trim());
  const model = (Device.modelName ?? '').trim();

  const name = [company, model].filter(Boolean).join(' ').trim();
  return name || 'Unknown Device';
}
