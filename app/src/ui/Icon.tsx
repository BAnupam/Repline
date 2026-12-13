import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { useTheme } from './theme';

/** Material symbol on Android, SF Symbol on iOS. */
export function Icon({ md, sf, size = 22, color }: { md: AndroidSymbol; sf?: SFSymbol; size?: number; color?: ColorValue }) {
  const t = useTheme();
  return <SymbolView name={{ android: md, ios: sf ?? 'circle', web: md }} size={size} tintColor={color ?? t.colors.text} />;
}
