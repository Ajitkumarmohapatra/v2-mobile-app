import * as Device from 'expo-device';
import { Platform } from 'react-native';

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function getHardwareDeviceName(): string {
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
