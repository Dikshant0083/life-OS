import { useColorScheme } from 'react-native';
import { useAppStore } from '@/store/useAppStore';
import { DARK_THEME, LIGHT_THEME, LifeTheme } from '@/theme/tokens';

export function useTheme(): LifeTheme {
  const sys = useColorScheme();
  const pref = useAppStore((s) => s.themePreference);
  const mode = pref === 'SYSTEM' ? (sys === 'dark' ? 'DARK' : 'LIGHT') : pref;
  return mode === 'LIGHT' ? LIGHT_THEME : DARK_THEME;
}
