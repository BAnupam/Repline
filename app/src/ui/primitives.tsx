/** Small, themed building blocks. Screens compose these instead of styling raw views. */
import { createContext, ReactNode, useContext, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextStyle, View, ViewProps, ViewStyle } from 'react-native';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from './theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  // Under a navigation header the header already clears the status bar.
  const headerHeight = useContext(HeaderHeightContext);
  const inner = <View style={{ padding: t.space.lg, gap: t.space.lg, paddingBottom: t.space.xxl * 2 }}>{children}</View>;
  return (
    <SafeAreaView edges={headerHeight ? [] : ['top']} style={{ flex: 1, backgroundColor: t.colors.bg }}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled">{inner}</ScrollView> : inner}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.colors.panel, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, padding: t.space.lg, gap: t.space.md }, style]}>
      {children}
    </View>
  );
}

type TextKind = 'eyebrow' | 'title' | 'heading' | 'body' | 'muted' | 'metric' | 'small';
export function T({ kind = 'body', children, style, numberOfLines }: { kind?: TextKind; children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const t = useTheme();
  const s: Record<TextKind, TextStyle> = {
    eyebrow: { fontSize: t.font.size.xs, letterSpacing: 1.2, fontWeight: '700', color: t.colors.accentText, textTransform: 'uppercase' },
    title: { fontSize: t.font.size.xxl, fontWeight: '700', color: t.colors.text, lineHeight: 42 },
    heading: { fontSize: t.font.size.lg, fontWeight: '700', color: t.colors.text },
    body: { fontSize: t.font.size.md, color: t.colors.text, lineHeight: 22 },
    muted: { fontSize: t.font.size.sm, color: t.colors.muted, lineHeight: 20 },
    metric: { fontSize: t.font.size.xl, fontWeight: '700', color: t.colors.text, fontVariant: ['tabular-nums'] },
    small: { fontSize: t.font.size.xs, color: t.colors.muted },
  };
  return (
    <Text style={[s[kind], style]} numberOfLines={numberOfLines} maxFontSizeMultiplier={1.3}>
      {children}
    </Text>
  );
}

/** Serif italic emphasis inside a title: <T kind="title">A little effort. <Em>A lasting change.</Em></T> */
export function Em({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={{ fontFamily: t.font.serif, fontStyle: 'italic', fontWeight: '400', color: t.colors.accentText }}>{children}</Text>;
}

type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';
export function Button({
  label, onPress, kind = 'secondary', disabled, busy, icon, accessibilityLabel, style, compact,
}: {
  label: string; onPress: () => void; kind?: ButtonKind; disabled?: boolean; busy?: boolean; icon?: ReactNode;
  accessibilityLabel?: string; style?: StyleProp<ViewStyle>; compact?: boolean;
}) {
  const t = useTheme();
  const bg = { primary: t.colors.accent, secondary: t.colors.raised, quiet: 'transparent', danger: 'transparent' }[kind];
  const fg = { primary: t.colors.onAccent, secondary: t.colors.text, quiet: t.colors.accentText, danger: t.colors.danger }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled || !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: compact ? 40 : t.touch,
          paddingHorizontal: compact ? t.space.md : t.space.lg,
          borderRadius: t.radius.pill,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: t.space.sm,
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        },
        style,
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : icon}
      <Text style={{ color: fg, fontWeight: '700', fontSize: t.font.size.md }} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

/** True inside a Row: fields then share the row's width; in a column they keep their height. */
const InRow = createContext(false);

export function Row({ children, style, gap, ...rest }: ViewProps & { children: ReactNode; gap?: number }) {
  const t = useTheme();
  return (
    <View {...rest} style={[{ flexDirection: 'row', alignItems: 'center', gap: gap ?? t.space.md }, style]}>
      <InRow.Provider value={true}>{children}</InRow.Provider>
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  const inRow = useContext(InRow);
  return (
    <View style={[{ gap: t.space.xs }, inRow && { flex: 1 }]}>
      <T kind="small">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.colors.muted}
        maxFontSizeMultiplier={1.3}
        style={[
          { minHeight: t.touch, borderRadius: t.radius.sm, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.raised, color: t.colors.text, paddingHorizontal: t.space.md, fontSize: t.font.size.md },
          style,
        ]}
        {...props}
      />
    </View>
  );
}

/** Number input that reports null for empty. Keeps its own text so "12." can be typed. */
export function NumberField({ label, value, onChange, decimals = true, ...rest }: Omit<TextInputProps, 'value' | 'onChange'> & { label: string; value: number | null; onChange: (v: number | null) => void; decimals?: boolean }) {
  const fmt = (v: number | null) => (v === null || v === undefined ? '' : String(v));
  const [text, setText] = useState(fmt(value));
  const parsed = text.trim() === '' ? null : Number(text.replace(',', '.'));
  // Follow outside changes (e.g. values carried into the next set).
  if ((parsed ?? null) !== (value ?? null) && !(Number.isNaN(parsed) && value === null)) {
    const next = fmt(value);
    if (next !== text) setText(next);
  }
  return (
    <Field
      label={label}
      keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      value={text}
      onChangeText={(s) => {
        const clean = s.replace(',', '.');
        if (clean !== '' && !/^\d*\.?\d*$/.test(clean)) return;
        setText(clean);
        if (clean === '' || clean === '.') return onChange(null);
        onChange(Number(clean));
      }}
      {...rest}
    />
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'muted' | 'danger' }) {
  const t = useTheme();
  const bg = { accent: t.colors.accentSoft, muted: t.colors.raised, danger: t.colors.raised }[tone];
  const fg = { accent: t.scheme === 'light' ? t.colors.accentText : t.colors.text, muted: t.colors.muted, danger: t.colors.danger }[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: t.radius.pill, paddingHorizontal: t.space.sm, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: t.font.size.xs, fontWeight: '700', letterSpacing: 0.6 }} maxFontSizeMultiplier={1.2}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const t = useTheme();
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height: 8, borderRadius: 4, backgroundColor: t.colors.raised, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: t.colors.accentStrong }} />
    </View>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.colors.border }} />;
}

export function Empty({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <T kind="muted" style={{ textAlign: 'center', paddingVertical: t.space.lg }}>{children}</T>;
}
