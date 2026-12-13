import { Pressable } from 'react-native';

import { addDays, fromLocalDate } from '@/domain/dates';
import { Icon } from '@/ui/Icon';
import { Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

import { useSelectedDate } from './hooks';

export function formatDay(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  return fromLocalDate(date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function DateHeader({ eyebrow }: { eyebrow: string }) {
  const t = useTheme();
  const { date, today, isToday, prev, next, setDate } = useSelectedDate();
  const btn = (label: string, icon: 'chevron_left' | 'chevron_right', onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ width: t.touch, height: t.touch, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.pill, backgroundColor: t.colors.panel, opacity: disabled ? 0.35 : 1 }}>
      <Icon md={icon} sf={icon === 'chevron_left' ? 'chevron.left' : 'chevron.right'} />
    </Pressable>
  );
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={() => setDate(today)} style={{ flex: 1 }}>
        <T kind="eyebrow">{eyebrow}</T>
        <T kind="title">{formatDay(date, today)}</T>
      </Pressable>
      <Row gap={t.space.sm}>
        {btn('Previous day', 'chevron_left', prev)}
        {btn('Next day', 'chevron_right', next, isToday)}
      </Row>
    </Row>
  );
}
