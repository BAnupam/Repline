import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { enqueueHealth } from '@/data/repos/health-outbox';
import { deleteWorkout, restoreWorkout, routineByName, saveWorkoutAsRoutine, updateWorkoutMeta } from '@/data/repos/workouts';
import { useCtx, useMutate } from '@/data/store';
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
  const [saved, setSaved] = useState<string | null>(null);
  const ctx = useCtx();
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

  // Spec 0003: save this workout as a routine; ask first if one with the same name exists.
  const canSave = w.status === 'completed' && sets.some((s) => s.completedAt);
  const saveAsRoutine = () => {
    const save = (replaceId: string | null) => {
      try {
        mutate((c) => saveWorkoutAsRoutine(c, id, replaceId));
        setSaved(replaceId ? 'Routine updated.' : 'Saved as a routine.');
      } catch (e) {
        Alert.alert('Could not save the routine', e instanceof Error ? e.message : String(e));
      }
    };
    const existing = routineByName(ctx, w.title);
    if (!existing) return save(null);
    Alert.alert('Routine already exists', `A routine called “${existing.name}” already exists.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Save as new', onPress: () => save(null) },
      { text: 'Replace it', onPress: () => save(existing.id) },
    ]);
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
      {canSave ? <Button label="Save as routine" onPress={saveAsRoutine} /> : null}
      {saved ? <T kind="muted">{saved}</T> : null}
      <Button kind="danger" label="Delete workout" onPress={() => Alert.alert('Delete workout?', w.title, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove }])} />
    </Screen>
  );
}
