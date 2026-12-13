import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { enqueueHealth } from '@/data/repos/health-outbox';
import { setSetting } from '@/data/repos/settings';
import { addExercise, discardWorkout, finishWorkout, getRoutine, saveRoutine } from '@/data/repos/workouts';
import { useMutate, useQuery, useSettings } from '@/data/store';
import { formatClock, secondsBetween } from '@/domain/dates';
import { isDone, volumeKg } from '@/domain/workout';
import { formatDuration, formatKg } from '@/features/common/format';
import { useNow } from '@/features/common/hooks';
import { ExercisePicker } from '@/features/train/ExercisePicker';
import { GuidedView } from '@/features/train/GuidedView';
import { RestTimer } from '@/features/train/RestTimer';
import { TableView } from '@/features/train/TableView';
import { useWorkoutView } from '@/features/train/workout-data';
import { Icon } from '@/ui/Icon';
import { Button, Card, Em, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const mutate = useMutate();
  const settings = useSettings();
  const view = useWorkoutView(id);
  const now = useNow(1000);
  const [picker, setPicker] = useState<'add' | 'switch' | null>(null);
  const [dismissedRest, setDismissedRest] = useState<string | null>(null);
  const [exIndex, setExIndex] = useState<number | null>(null);
  const routineName = useQuery((ctx) => (view?.detail.workout.routineId ? getRoutine(ctx, view.detail.workout.routineId)?.routine.name ?? null : null), [view?.detail.workout.routineId]);

  if (!view) return null;
  const { workout } = view.detail;
  const exs = view.detail.exercises;
  const allSets = exs.flatMap((e) => e.sets);
  const done = allSets.filter(isDone);

  if (workout.status !== 'active') return <Summary id={id} />;

  // Resume on the first exercise that still has an open set.
  const firstOpenEx = Math.max(0, exs.findIndex((e) => e.sets.some((s) => !isDone(s))));
  const currentEx = Math.min(exIndex ?? firstOpenEx, Math.max(0, exs.length - 1));
  const mode = settings.workout.view;
  const showRest = view.restSince && dismissedRest !== view.restSince;

  const finish = () => {
    if (!done.length) return Alert.alert('Nothing logged yet', 'Log at least one set before finishing, or discard the workout.');
    const dropped = allSets.length - done.length;
    Alert.alert('Finish workout?', `${done.length} of ${allSets.length} planned sets done.${dropped ? ` ${dropped} unfinished ${dropped === 1 ? 'set' : 'sets'} will be dropped.` : ''}`, [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Finish',
        onPress: () =>
          mutate((ctx) => {
            finishWorkout(ctx, id);
            enqueueHealth(ctx, 'workout', id, 'upsert');
          }),
      },
    ]);
  };

  const discard = () =>
    Alert.alert('Discard workout?', 'The sets you logged in this workout will be removed.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          mutate((ctx) => discardWorkout(ctx, id));
          router.back();
        },
      },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <View style={{ paddingHorizontal: t.space.lg, paddingTop: t.space.sm, gap: t.space.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Minimise workout" onPress={() => router.back()} style={{ width: t.touch, height: t.touch, justifyContent: 'center' }}>
            <Icon md="chevron_left" sf="chevron.down" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T kind="heading" numberOfLines={1}>
              {workout.title}
            </T>
            <T kind="small">
              {formatClock(secondsBetween(workout.startedAt, now))} · {done.length} sets
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mode === 'guided' ? 'Switch to table view' : 'Switch to guided view'}
            onPress={() => mutate((ctx) => setSetting(ctx, 'workout', { ...settings.workout, view: mode === 'guided' ? 'table' : 'guided' }))}
            style={{ width: t.touch, height: t.touch, alignItems: 'center', justifyContent: 'center' }}>
            <Icon md={mode === 'guided' ? 'table_rows' : 'view_agenda'} sf={mode === 'guided' ? 'tablecells' : 'rectangle.stack'} />
          </Pressable>
          <Button compact kind="primary" label="Finish" onPress={finish} />
        </Row>
        {showRest ? <RestTimer since={view.restSince!} chime={settings.workout.restChime} onReady={() => setDismissedRest(view.restSince)} /> : null}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={{ padding: t.space.lg, gap: t.space.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          {exs.length === 0 ? (
            <Card>
              <T kind="heading">
                Ready when you are. <Em>Add your first exercise.</Em>
              </T>
            </Card>
          ) : mode === 'guided' ? (
            <GuidedView view={view} exIndex={currentEx} setExIndex={setExIndex} onSwitch={() => setPicker('switch')} onLogged={() => setDismissedRest(null)} />
          ) : (
            <TableView view={view} onLogged={() => setDismissedRest(null)} />
          )}
          <Button label="Add exercise" onPress={() => setPicker('add')} />
          <Button kind="danger" label="Discard workout" onPress={discard} />
          {routineName ? <T kind="small" style={{ textAlign: 'center' }}>From routine “{routineName}”</T> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ExercisePicker
        visible={picker !== null}
        title={picker === 'switch' ? 'Switch exercise' : 'Add exercise'}
        onClose={() => setPicker(null)}
        onPick={(exerciseId) => {
          const existing = exs.findIndex((e) => e.exerciseId === exerciseId);
          if (picker === 'switch' && existing >= 0) setExIndex(existing);
          else {
            mutate((ctx) => addExercise(ctx, id, exerciseId));
            setExIndex(exs.length);
          }
          setPicker(null);
        }}
      />
    </SafeAreaView>
  );
}

function Summary({ id }: { id: string }) {
  const t = useTheme();
  const mutate = useMutate();
  const view = useWorkoutView(id);
  const [saved, setSaved] = useState<string | null>(null);
  if (!view) return null;
  const { workout } = view.detail;
  const sets = view.detail.exercises.flatMap((e) => e.sets);
  const duration = workout.endedAt ? secondsBetween(workout.startedAt, new Date(workout.endedAt)) : null;
  const routineExercises = view.detail.exercises
    .filter((e) => e.sets.length)
    .map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.map((s) => ({ setType: s.setType, weightKg: s.weightKg, reps: s.reps, distanceM: s.distanceM, durationS: s.durationS })) }));

  const saveRoutineFrom = (update: boolean) => {
    mutate((ctx) => saveRoutine(ctx, update ? workout.routineId : null, workout.title, routineExercises));
    setSaved(update ? 'Routine updated.' : 'Saved as a routine.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: t.space.lg, gap: t.space.lg }}>
        <View>
          <T kind="eyebrow">Workout complete</T>
          <T kind="title">
            Nicely done. <Em>That counts.</Em>
          </T>
        </View>
        <Card>
          <T kind="heading">{workout.title}</T>
          <Row style={{ justifyContent: 'space-between' }}>
            {[
              ['Sets', String(sets.length)],
              ['Exercises', String(view.detail.exercises.filter((e) => e.sets.length).length)],
              ['Volume', formatKg(volumeKg(sets))],
              ['Time', formatDuration(duration)],
            ].map(([label, value]) => (
              <View key={label} style={{ alignItems: 'center', flex: 1 }}>
                <T kind="metric" style={{ fontSize: 22 }}>{value}</T>
                <T kind="small">{label}</T>
              </View>
            ))}
          </Row>
        </Card>
        {saved ? (
          <T kind="muted">{saved}</T>
        ) : (
          <Row>
            {workout.routineId ? <Button label="Update routine" onPress={() => saveRoutineFrom(true)} style={{ flex: 1 }} /> : null}
            <Button label="Save as routine" onPress={() => saveRoutineFrom(false)} style={{ flex: 1 }} />
          </Row>
        )}
        <Button kind="primary" label="Done" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}
