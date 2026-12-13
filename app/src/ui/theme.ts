/** Design tokens taken from the prototype's refinement.css (spec §4). Colours only come from here. */
import { createContext, useContext } from 'react';

export type Accent = 'peach' | 'sage' | 'lavender' | 'sky' | 'rose';
export type Scheme = 'light' | 'dark';

const ACCENTS: Record<Accent, { base: string; soft: string; strong: string; ink: string; pale: string; label: string }> = {
  peach: { label: 'Peach', base: '#ffb98b', soft: '#ffd7ae', strong: '#f9a16d', ink: '#a64e23', pale: '#ffead7' },
  sage: { label: 'Sage', base: '#b9cfad', soft: '#d4e3c9', strong: '#a6c198', ink: '#48683b', pale: '#e9f0e3' },
  lavender: { label: 'Lavender', base: '#c9b9e5', soft: '#e0d4ef', strong: '#b5a0d9', ink: '#685086', pale: '#f0e8f7' },
  sky: { label: 'Sky', base: '#acd0e1', soft: '#cee5ef', strong: '#94bed4', ink: '#3e6b80', pale: '#e6f1f6' },
  rose: { label: 'Rose', base: '#e6b6c4', soft: '#f0d2dc', strong: '#dba0b3', ink: '#89495d', pale: '#fae8ed' },
};
export const ACCENT_OPTIONS = (Object.keys(ACCENTS) as Accent[]).map((key) => ({ key, ...ACCENTS[key] }));

const BASE = {
  light: { bg: '#f5f5f3', panel: '#ffffff', raised: '#f0f0ed', text: '#191919', muted: '#73736d', border: '#e7e7e2', danger: '#b02a36', success: '#456934' },
  dark: { bg: '#151515', panel: '#202020', raised: '#2c2c2a', text: '#f5f5f2', muted: '#aaa9a3', border: '#383836', danger: '#ffa8a8', success: '#b6d29d' },
};

export function makeTheme(scheme: Scheme, accent: Accent) {
  const a = ACCENTS[accent];
  const c = BASE[scheme];
  return {
    scheme,
    accent,
    colors: {
      ...c,
      accent: a.base,
      accentSoft: scheme === 'light' ? a.pale : a.ink,
      accentStrong: a.strong,
      // Readable accent text: the ink colour on light, the base colour on dark.
      accentText: scheme === 'light' ? a.ink : a.base,
      onAccent: '#191919',
    },
    space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
    radius: { sm: 10, md: 16, lg: 24, pill: 999 },
    font: {
      // System sans for UI; a serif italic for the emphasis words in headings (prototype style).
      serif: 'serif',
      size: { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, xxl: 36 },
    },
    touch: 48,
  } as const;
}

export type Theme = ReturnType<typeof makeTheme>;
export const ThemeContext = createContext<Theme>(makeTheme('light', 'peach'));
export const useTheme = () => useContext(ThemeContext);
