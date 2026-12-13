import { ReactNode, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '../data/store';
import { makeTheme, ThemeContext } from './theme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const { appearance } = useSettings();
  const scheme = appearance.scheme === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance.scheme;
  const theme = useMemo(() => makeTheme(scheme, appearance.accent), [scheme, appearance.accent]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}
