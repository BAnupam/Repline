import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { enqueueHealth } from '@/data/repos/health-outbox';
import { deleteWorkout, restoreWorkout, updateWorkoutMeta } from '@/data/repos/workouts';
import { useMutate } from '@/data/store';
import { secondsBetween, toLocalDate } from '@/domain/dates';
import { volumeKg } from '@/domain/workout';
import { formatDay } from '@/features/common/DateHeader';
import { formatDuration, formatKg } from '@/features/common/format';
import { useUndo } from '@/features/common/Undo';
import { TableView } from '@/features/train/TableView';
import { useWorkoutView } from '@/features/train/workout-data';
import { Button, Card, Field, Screen, T } from '@/ui/primitives';

/** Workout detail: title, notes and sets are editable; delete has 10 s undo (spec §3.2). */
export default function WorkoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const view = useWorkoutView(id);
  const mutate = useMutate();
  const undo = useUndo();
  const [title, setTitle] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  if (!view) return null;
  const w = view.detail.workout;
  const sets = view.detail.exercises.flatMap((e) => e.sets);
  const fromApp = w.source === 'app';

  const saveMeta = () =>
    mutate((ctx) => {
      updateWorkoutMeta(ctx, id, { ...(title !== null ? { title: title.trim() || w.title } : {}), ...(notes !== null ? { notes: notes.trim() || null } : {}) });
      if (fromApp) enqueueHealth(ctx, 'workout', id, 'upsert');
    });

  const remove = () => {
    mutate((ctx) => {
      deleteWorkout(ctx, id);
      if (w.hcRecordId) enqueueHealth(ctx, 'workout', id, 'delete');
    });
    undo('Workout deleted', () =>
      mutate((ctx) => {
        restoreWorkout(ctx, id);
        if (w.hcRecordId) enqueueHealth(ctx, 'workout', id, 'upsert');
      }),
    );
    router.back();
  };

  return (
    <Screen>
      <T kind="eyebrow">
        {formatDay(w.localDate, toLocalDate(new Date()))}
        {w.source === 'hevy' ? ' · imported from Hevy' : ''}
      </T>
      <Card>
        <Field label="Title" value={title ?? w.title} onChangeText={setTitle} onBlur={saveMeta} />
        <Field label="Notes" value={notes ?? w.notes ?? ''} onChangeText={setNotes} onBlur={saveMeta} multiline />
        <T kind="small">
          {formatDuration(w.endedAt ? secondsBetween(w.startedAt, new Date(w.endedAt)) : null)} · {sets.filter((s) => s.completedAt).length} sets · {formatKg(volumeKg(sets))}
        </T>
      </Card>
      <TableView view={view} onLogged={() => fromApp && mutate((ctx) => enqueueHealth(ctx, 'workout', id, 'upsert'))} />
      <Button kind="danger" label="Delete workout" onPress={() => Alert.alert('Delete workout?', w.title, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove }])} />
    </Screen>
  );
}
