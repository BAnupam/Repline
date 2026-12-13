import { router } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';

import { ActiveWorkoutExists, getActiveWorkout, listRoutines, listWorkouts, routineLastDone, startWorkout, summarizeWorkouts } from '@/data/repos/workouts';
import { useMutate, useQuery } from '@/data/store';
import { formatDay } from '@/features/common/DateHeader';
import { formatDuration, formatKg } from '@/features/common/format';
import { toLocalDate } from '@/domain/dates';
import { Badge, Button, Card, Em, Empty, Row, Screen, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

export default function TrainScreen() {
  const t = useTheme();
  const mutate = useMutate();
  const today = toLocalDate(new Date());
  const active = useQuery(getActiveWorkout, []);
  const routines = useQuery(listRoutines, []);
  const lastDone = useQuery(routineLastDone, []);
  const history = useQuery((ctx) => summarizeWorkouts(ctx, listWorkouts(ctx, { limit: 50 })), []);

  const start = (title: string, routineId?: string) => {
    try {
      const id = mutate((ctx) => startWorkout(ctx, { title, localDate: toLocalDate(ctx.now()), routineId }));
      router.push(`/workout/${id}`);
    } catch (e) {
      if (e instanceof ActiveWorkoutExists) {
        Alert.alert('Workout in progress', 'Finish or discard the current workout first.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Resume', onPress: () => router.push(`/workout/${e.workoutId}`) },
        ]);
      } else throw e;
    }
  };

  return (
    <Screen>
      <View>
        <T kind="eyebrow">Train</T>
        <T kind="title">
          A little effort. <Em>A lasting change.</Em>
        </T>
      </View>

      {active ? (
        <Card style={{ backgroundColor: t.colors.accentSoft, borderColor: t.colors.accent }}>
          <T kind="eyebrow">In progress</T>
          <T kind="heading">{active.title}</T>
          <Button kind="primary" label="Resume workout" onPress={() => router.push(`/workout/${active.id}`)} />
        </Card>
      ) : (
        <Button kind="primary" label="Start empty workout" onPress={() => start('Workout')} />
      )}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="heading">Routines</T>
          <Button compact kind="quiet" label="New" onPress={() => router.push('/routine/new')} />
        </Row>
        {routines.length === 0 ? (
          <Empty>No routines yet. Create one, or import your Hevy history from Settings.</Empty>
        ) : (
          routines.map((r) => (
            <Row key={r.id} style={{ justifyContent: 'space-between' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${r.name}`} onPress={() => router.push(`/routine/${r.id}`)} style={{ flex: 1, minHeight: t.touch, justifyContent: 'center' }}>
                <T kind="body" numberOfLines={2} style={{ fontWeight: '600' }}>
                  {r.name}
                </T>
                <T kind="small">
                  {r.exerciseCount} exercises{lastDone.get(r.id) ? ` · last ${formatDay(lastDone.get(r.id)!, today)}` : ''}
                </T>
              </Pressable>
              <Button compact label="Start" disabled={!!active} onPress={() => start(r.name, r.id)} accessibilityLabel={`Start ${r.name}`} />
            </Row>
          ))
        )}
      </Card>

      <Card>
        <T kind="heading">History</T>
        {history.length === 0 ? (
          <Empty>Finished workouts show up here.</Empty>
        ) : (
          history.map((w) => (
            <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`Open ${w.title}`} onPress={() => router.push(`/history/${w.id}`)} style={{ minHeight: t.touch, gap: 2 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T kind="body" numberOfLines={1} style={{ flex: 1, fontWeight: '600' }}>
                  {w.title}
                </T>
                <Badge tone="muted" label={formatDay(w.localDate, today)} />
              </Row>
              <T kind="small">
                {formatDuration(w.durationS)} · {w.setsDone} sets{w.volumeKg ? ` · ${formatKg(w.volumeKg)}` : ''}
              </T>
            </Pressable>
          ))
        )}
      </Card>
    </Screen>
  );
}
