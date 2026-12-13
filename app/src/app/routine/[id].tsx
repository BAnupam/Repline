import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { getExercises } from '@/data/repos/exercises';
import { deleteRoutine, getRoutine, saveRoutine } from '@/data/repos/workouts';
import { useMutate, useQuery } from '@/data/store';
import type { SetValues } from '@/domain/workout';
import { formatSet, SET_TYPE_LABEL } from '@/features/common/format';
import { ExercisePicker } from '@/features/train/ExercisePicker';
import { SetFields } from '@/features/train/SetFields';
import { Button, Card, Field, NumberField, Row, Screen, T } from '@/ui/primitives';

type Planned = { key: string; exerciseId: string; restSeconds: number | null; sets: SetValues[] };
let seq = 0;
const blankSet = (): SetValues => ({ setType: 'normal', weightKg: null, reps: null, distanceM: null, durationS: null });

export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const existing = useQuery((ctx) => (isNew ? null : getRoutine(ctx, id)), [id]);
  if (!isNew && !existing) return null;
  return <Editor id={isNew ? null : id} initial={existing} />;
}

function Editor({ id, initial }: { id: string | null; initial: ReturnType<typeof getRoutine> }) {
  const mutate = useMutate();
  const [name, setName] = useState(initial?.routine.name ?? '');
  const [items, setItems] = useState<Planned[]>(() => (initial?.exercises ?? []).map((e) => ({ key: `r${++seq}`, exerciseId: e.exerciseId, restSeconds: e.restSeconds, sets: e.sets })));
  const [picking, setPicking] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const names = useQuery((ctx) => getExercises(ctx, items.map((i) => i.exerciseId)), [items.map((i) => i.exerciseId).join(',')]);

  const patch = (key: string, p: Partial<Planned>) => setItems((l) => l.map((i) => (i.key === key ? { ...i, ...p } : i)));
  const move = (idx: number, d: -1 | 1) =>
    setItems((l) => {
      const j = idx + d;
      if (j < 0 || j >= l.length) return l;
      const copy = l.slice();
      [copy[idx], copy[j]] = [copy[j], copy[idx]];
      return copy;
    });

  const save = () => {
    if (!name.trim()) return Alert.alert('Name your routine', 'Give it a name you will recognise, like “Upper A”.');
    mutate((ctx) => saveRoutine(ctx, id, name, items.map((i) => ({ exerciseId: i.exerciseId, restSeconds: i.restSeconds, sets: i.sets }))));
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit routine' : 'New routine' }} />
      <Field label="Routine name" value={name} onChangeText={setName} placeholder="e.g. Upper A" />
      {items.map((it, idx) => {
        const ex = names.get(it.exerciseId);
        if (!ex) return null;
        const open = expanded === it.key;
        return (
          <Card key={it.key}>
            <T kind="heading">{ex.name}</T>
            <T kind="small">{it.sets.length ? it.sets.map((s) => (s.setType === 'normal' ? '' : `${SET_TYPE_LABEL[s.setType]} `) + formatSet(ex.kind, s)).join(' · ') : 'No planned sets'}</T>
            <Row style={{ flexWrap: 'wrap' }} gap={8}>
              <Button compact label={open ? 'Done' : 'Edit sets'} onPress={() => setExpanded(open ? null : it.key)} />
              <Button compact label="↑" accessibilityLabel={`Move ${ex.name} up`} disabled={idx === 0} onPress={() => move(idx, -1)} />
              <Button compact label="↓" accessibilityLabel={`Move ${ex.name} down`} disabled={idx === items.length - 1} onPress={() => move(idx, 1)} />
              <Button compact kind="danger" label="Remove" onPress={() => setItems((l) => l.filter((x) => x.key !== it.key))} />
            </Row>
            {open ? (
              <>
                <NumberField label="Default rest (seconds, optional)" decimals={false} value={it.restSeconds} onChange={(v) => patch(it.key, { restSeconds: v === null ? null : Math.round(v) })} />
                {it.sets.map((s, j) => (
                  <Card key={j} style={{ padding: 12 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T kind="body" style={{ fontWeight: '600' }}>
                        {SET_TYPE_LABEL[s.setType]} {j + 1}
                      </T>
                      <Row gap={4}>
                        <Button compact kind="quiet" label={s.setType === 'warmup' ? 'Make normal' : 'Make warm-up'} onPress={() => patch(it.key, { sets: it.sets.map((x, k) => (k === j ? { ...x, setType: x.setType === 'warmup' ? 'normal' : 'warmup' } : x)) })} />
                        <Button compact kind="danger" label="✕" accessibilityLabel={`Remove set ${j + 1}`} onPress={() => patch(it.key, { sets: it.sets.filter((_, k) => k !== j) })} />
                      </Row>
                    </Row>
                    <SetFields kind={ex.kind} value={{ ...s, rpe: null }} onChange={(v) => patch(it.key, { sets: it.sets.map((x, k) => (k === j ? { ...x, weightKg: v.weightKg, reps: v.reps, distanceM: v.distanceM, durationS: v.durationS } : x)) })} />
                  </Card>
                ))}
                <Button compact label="Add set" onPress={() => patch(it.key, { sets: [...it.sets, it.sets.length ? { ...it.sets[it.sets.length - 1] } : blankSet()] })} />
              </>
            ) : null}
          </Card>
        );
      })}
      <Button label="Add exercise" onPress={() => setPicking(true)} />
      <Button kind="primary" label="Save routine" onPress={save} />
      {id ? (
        <Button
          kind="danger"
          label="Delete routine"
          onPress={() =>
            Alert.alert('Delete routine?', 'Past workouts stay in your history.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => {
                  mutate((ctx) => deleteRoutine(ctx, id));
                  router.back();
                },
              },
            ])
          }
        />
      ) : null}
      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(exerciseId) => {
          setItems((l) => [...l, { key: `r${++seq}`, exerciseId, restSeconds: null, sets: [blankSet(), blankSet(), blankSet()] }]);
          setPicking(false);
        }}
      />
    </Screen>
  );
}
