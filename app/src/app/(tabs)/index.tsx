import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { dayTotals, getRecovery, latestMeals, latestRecovery, mealsForDate } from '@/data/repos/meals';
import { getActiveWorkout, listWorkouts, summarizeWorkouts } from '@/data/repos/workouts';
import { useQuery, useSettings } from '@/data/store';
import { DateHeader, formatDay } from '@/features/common/DateHeader';
import { formatDuration, formatKg } from '@/features/common/format';
import { useSelectedDate } from '@/features/common/hooks';
import { AttentionStrip } from '@/features/fuel/AttentionStrip';
import { NutritionCard } from '@/features/fuel/NutritionCard';
import { Badge, Button, Card, Empty, Row, Screen, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

type Activity = { key: string; at: string; title: string; detail: string; kind: string; href: string };

export default function TodayScreen() {
  const t = useTheme();
  const { date, today } = useSelectedDate();
  const settings = useSettings();
  const active = useQuery(getActiveWorkout, []);
  const workouts = useQuery((ctx) => summarizeWorkouts(ctx, listWorkouts(ctx, { localDate: date })), [date]);
  const totals = useQuery((ctx) => dayTotals(ctx, date), [date]);
  const pending = useQuery((ctx) => mealsForDate(ctx, date).filter((m) => m.status === 'pending_estimate').length, [date]);
  const recovery = useQuery((ctx) => getRecovery(ctx, date), [date]);
  const activity = useQuery((ctx): Activity[] => {
    const w = summarizeWorkouts(ctx, listWorkouts(ctx, { limit: 10 })).map((x) => ({ key: `w${x.id}`, at: x.startedAt, title: x.title, detail: `${x.setsDone} sets${x.volumeKg ? ` · ${formatKg(x.volumeKg)}` : ''}`, kind: 'Workout', href: `/history/${x.id}` }));
    const m = latestMeals(ctx, 10).map((x) => ({ key: `m${x.id}`, at: x.loggedAt, title: x.description || 'Meal', detail: x.status === 'pending_estimate' ? 'Waiting for estimate' : `${Math.round(x.kcal)} kcal`, kind: 'Meal', href: `/meal/${x.id}` }));
    const r = latestRecovery(ctx, 10).map((x) => ({ key: `r${x.id}`, at: x.updatedAt, title: 'Check-in', detail: formatDay(x.localDate, today), kind: 'Recovery', href: `/checkin/${x.localDate}` }));
    return [...w, ...m, ...r].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 10);
  }, [today]);

  return (
    <Screen>
      <DateHeader eyebrow="Today" />
      <AttentionStrip />

      <Card>
        <T kind="eyebrow">Training</T>
        {active ? (
          <>
            <T kind="heading">{active.title} is in progress</T>
            <Button kind="primary" label="Resume" onPress={() => router.push(`/workout/${active.id}`)} />
          </>
        ) : workouts.length === 0 ? (
          <>
            <T kind="muted">No workout logged {date === today ? 'yet today' : 'on this day'}. Rest days count too.</T>
            <Button kind="primary" label="Start a routine" onPress={() => router.navigate('/train')} />
          </>
        ) : null}
        {workouts.map((w) => (
          <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`Open ${w.title}`} onPress={() => router.push(`/history/${w.id}`)} style={{ minHeight: t.touch, justifyContent: 'center' }}>
            <T kind="body" style={{ fontWeight: '600' }}>
              {w.title}
            </T>
            <T kind="small">
              {formatDuration(w.durationS)} · {w.setsDone} sets{w.volumeKg ? ` · ${formatKg(w.volumeKg)}` : ''}
            </T>
          </Pressable>
        ))}
      </Card>

      <Pressable accessibilityRole="button" accessibilityLabel="Open Fuel" onPress={() => router.navigate('/fuel')}>
        <NutritionCard totals={totals} targets={settings.targets} pending={pending} />
      </Pressable>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="eyebrow">Recovery</T>
          <Button compact kind="quiet" label={recovery ? 'Edit' : 'Check in'} onPress={() => router.push(`/checkin/${date}`)} />
        </Row>
        {recovery ? (
          <Row style={{ justifyContent: 'space-between' }}>
            {[
              ['Sleep', recovery.sleepH !== null ? `${recovery.sleepH} h` : '—'],
              ['Water', recovery.waterL !== null ? `${recovery.waterL} L` : '—'],
              ['Energy', recovery.energy !== null ? `${recovery.energy}/5` : '—'],
            ].map(([label, value]) => (
              <View key={label} style={{ flex: 1 }}>
                <T kind="small">{label}</T>
                <T kind="heading">{value}</T>
              </View>
            ))}
          </Row>
        ) : (
          <T kind="muted">Not logged.</T>
        )}
      </Card>

      <Card>
        <T kind="heading">Recent activity</T>
        {activity.length === 0 ? (
          <Empty>Your workouts, meals and check-ins will show up here.</Empty>
        ) : (
          activity.map((a) => (
            <Pressable key={a.key} accessibilityRole="button" accessibilityLabel={`Open ${a.title}`} onPress={() => router.push(a.href as never)} style={{ minHeight: t.touch, justifyContent: 'center' }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T kind="body" numberOfLines={1} style={{ flex: 1 }}>
                  {a.title}
                </T>
                <Badge tone="muted" label={a.kind} />
              </Row>
              <T kind="small">{a.detail}</T>
            </Pressable>
          ))
        )}
      </Card>
    </Screen>
  );
}
