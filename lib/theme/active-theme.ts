import { colorScheme, useColorScheme } from 'nativewind';
import { Appearance } from 'react-native';

export type ActiveTheme = 'light' | 'dark';

export function getActiveTheme(): ActiveTheme {
  const rendered = colorScheme.get();
  if (rendered === 'dark' || rendered === 'light') return rendered;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export function useActiveTheme(): ActiveTheme {
  const { colorScheme: rendered } = useColorScheme();
  return rendered === 'dark' ? 'dark' : 'light';
}
