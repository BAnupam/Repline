import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { addSet, completeSet, deleteSet, moveExercise, removeExercise, updateSet, type WorkoutSetRow } from '@/data/repos/workouts';
import { useMutate } from '@/data/store';
import { isDone, SetType, validateSet, type ExerciseKind } from '@/domain/workout';
import { formatSet, SET_TYPE_SHORT } from '@/features/common/format';
import { Icon } from '@/ui/Icon';
import { Button, Card, NumberField, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

import { WorkoutView } from './workout-data';

const NEXT_TYPE: Record<SetType, SetType> = { normal: 'warmup', warmup: 'failure', failure: 'drop', drop: 'normal' };

/** Hevy-style: every exercise with its sets as rows (type, previous, values, ✓). */
export function TableView({ view, onLogged }: { view: WorkoutView; onLogged: () => void }) {
  const t = useTheme();
  const mutate = useMutate();
  const workoutId = view.detail.workout.id;
  return (
    <View style={{ gap: t.space.lg }}>
      {view.detail.exercises.map((we, i) => {
        const ex = view.exercises.get(we.exerciseId);
        if (!ex) return null;
        const last = view.lastTime.get(we.id) ?? [];
        return (
          <Card key={we.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T kind="heading" style={{ flex: 1 }}>
                {ex.name}
              </T>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Options for ${ex.name}`}
                onPress={() =>
                  Alert.alert(ex.name, undefined, [
                    ...(i > 0 ? [{ text: 'Move up', onPress: () => mutate((ctx) => moveExercise(ctx, workoutId, we.id, -1)) }] : []),
                    ...(i < view.detail.exercises.length - 1 ? [{ text: 'Move down', onPress: () => mutate((ctx) => moveExercise(ctx, workoutId, we.id, 1)) }] : []),
                    { text: 'Remove exercise', style: 'destructive' as const, onPress: () => mutate((ctx) => removeExercise(ctx, we.id)) },
                    { text: 'Cancel', style: 'cancel' as const },
                  ])
                }
                style={{ width: t.touch, height: t.touch, alignItems: 'center', justifyContent: 'center' }}>
                <Icon md="more_vert" sf="ellipsis" />
              </Pressable>
            </Row>
            <Row gap={t.space.sm}>
              <T kind="small" style={{ width: 40 }}>Set</T>
              <T kind="small" style={{ flex: 1.3 }}>Previous</T>
              <T kind="small" style={{ flex: 2 }}>Values</T>
              <T kind="small" style={{ width: t.touch, textAlign: 'center' }}>✓</T>
            </Row>
            {we.sets.map((s, j) => (
              <SetRow key={s.id} set={s} index={j} kind={ex.kind} previous={last[j] ? formatSet(ex.kind, last[j]) : '—'} onLogged={onLogged} mutate={mutate} />
            ))}
            <Button compact kind="quiet" label="Add set" onPress={() => mutate((ctx) => addSet(ctx, we.id))} />
          </Card>
        );
      })}
    </View>
  );
}

function SetRow({ set, index, kind, previous, onLogged, mutate }: { set: WorkoutSetRow; index: number; kind: ExerciseKind; previous: string; onLogged: () => void; mutate: ReturnType<typeof useMutate> }) {
  const t = useTheme();
  const [error, setError] = useState<string | null>(null);
  const done = isDone(set);
  const save = (patch: Partial<WorkoutSetRow>) => mutate((ctx) => updateSet(ctx, set.id, patch));
  const toggle = () => {
    if (done) return save({ completedAt: null });
    const problem = validateSet(kind, set);
    if (problem) return setError(problem);
    setError(null);
    mutate((ctx) => completeSet(ctx, set.id));
    onLogged();
  };
  const minutes = set.durationS === null ? null : Math.round((set.durationS / 60) * 100) / 100;
  return (
    <View style={{ gap: 2 }}>
      <Row gap={t.space.sm} style={{ backgroundColor: done ? t.colors.accentSoft : 'transparent', borderRadius: t.radius.sm, paddingVertical: 2 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Set ${index + 1} type ${set.setType}. Tap to change, hold to delete`}
          onPress={() => save({ setType: NEXT_TYPE[set.setType] })}
          onLongPress={() => mutate((ctx) => deleteSet(ctx, set.id))}
          style={{ width: 40, height: t.touch, alignItems: 'center', justifyContent: 'center' }}>
          <T kind="body" style={{ fontWeight: '700' }}>{SET_TYPE_SHORT[set.setType] || index + 1}</T>
        </Pressable>
        <T kind="small" style={{ flex: 1.3 }} numberOfLines={2}>
          {previous}
        </T>
        <Row gap={4} style={{ flex: 2 }}>
          {kind === 'weight_reps' ? <NumberField label="kg" value={set.weightKg} onChange={(v) => save({ weightKg: v })} /> : null}
          {kind === 'weight_reps' || kind === 'bodyweight_reps' ? <NumberField label="reps" decimals={false} value={set.reps} onChange={(v) => save({ reps: v === null ? null : Math.round(v) })} /> : null}
          {kind === 'distance_duration' ? <NumberField label="km" value={set.distanceM === null ? null : set.distanceM / 1000} onChange={(v) => save({ distanceM: v === null ? null : Math.round(v * 1000) })} /> : null}
          {kind === 'duration' || kind === 'distance_duration' ? <NumberField label="min" value={minutes} onChange={(v) => save({ durationS: v === null ? null : Math.round(v * 60) })} /> : null}
        </Row>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`Set ${index + 1} done`}
          accessibilityState={{ checked: done }}
          onPress={toggle}
          style={{ width: t.touch, height: t.touch, borderRadius: t.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? t.colors.accent : t.colors.raised }}>
          <Icon md="check" sf="checkmark" color={done ? t.colors.onAccent : t.colors.muted} />
        </Pressable>
      </Row>
      {error ? <T kind="small" style={{ color: t.colors.danger }}>{error}</T> : null}
    </View>
  );
}
