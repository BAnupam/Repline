import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { addSet, completeSet, updateSet } from '@/data/repos/workouts';
import { useMutate } from '@/data/store';
import { carryForward, isDone, SetType, validateSet } from '@/domain/workout';
import { formatSet, SET_TYPE_LABEL, SET_TYPE_SHORT } from '@/features/common/format';
import { Badge, Button, Card, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

import { Draft, SetFields } from './SetFields';
import { EXERCISE_IMAGE_BASE, WorkoutView } from './workout-data';

const NEXT_TYPE: Record<SetType, SetType> = { normal: 'warmup', warmup: 'failure', failure: 'drop', drop: 'normal' };

/** One exercise, one set at a time (spec §3.2). */
export function GuidedView({ view, exIndex, setExIndex, onSwitch, onLogged }: { view: WorkoutView; exIndex: number; setExIndex: (i: number) => void; onSwitch: () => void; onLogged: () => void }) {
  const t = useTheme();
  const mutate = useMutate();
  const exs = view.detail.exercises;
  const we = exs[Math.min(exIndex, exs.length - 1)];
  const ex = we ? view.exercises.get(we.exerciseId) : undefined;
  const firstOpen = we ? we.sets.findIndex((s) => !isDone(s)) : -1;
  const [picked, setPicked] = useState<{ weId: string; setId: string } | null>(null);
  const current = we?.sets.find((s) => s.id === (picked?.weId === we?.id ? picked?.setId : undefined)) ?? (firstOpen >= 0 ? we?.sets[firstOpen] : undefined);
  const [draft, setDraft] = useState<{ setId: string; v: Draft } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!we || !ex) return null;
  const value: Draft = draft && current && draft.setId === current.id ? draft.v : current ? { weightKg: current.weightKg, reps: current.reps, rpe: current.rpe, distanceM: current.distanceM, durationS: current.durationS } : { weightKg: null, reps: null, rpe: null, distanceM: null, durationS: null };
  const position = current ? we.sets.indexOf(current) : -1;
  const last = view.lastTime.get(we.id) ?? [];
  const lastAt = last[position] ?? null;

  const log = () => {
    if (!current) return;
    const problem = validateSet(ex.kind, { ...value, setType: current.setType });
    if (problem) return setError(problem);
    setError(null);
    mutate((ctx) => {
      completeSet(ctx, current.id, value);
      const next = we.sets.slice(position + 1).find((s) => !isDone(s));
      if (next) {
        const carried = carryForward({ ...value, setType: current.setType }, { ...next, rpe: next.rpe });
        updateSet(ctx, next.id, { weightKg: carried.weightKg, reps: carried.reps, distanceM: carried.distanceM, durationS: carried.durationS });
      }
    });
    setDraft(null);
    setPicked(null);
    onLogged();
  };

  const image = ex.imagePaths?.[0];
  const doneCount = we.sets.filter(isDone).length;

  return (
    <View style={{ gap: t.space.lg }}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="eyebrow">
            Exercise {exIndex + 1} of {exs.length}
          </T>
          <Button compact kind="quiet" label="Equipment busy?" onPress={onSwitch} />
        </Row>
        <T kind="heading">{ex.name}</T>
        {image ? <Image source={{ uri: EXERCISE_IMAGE_BASE + image }} style={{ height: 160, borderRadius: t.radius.md, backgroundColor: t.colors.raised }} contentFit="contain" cachePolicy="disk" accessibilityLabel={`${ex.name} illustration`} /> : null}
        {we.notes ? <T kind="muted">{we.notes}</T> : null}

        <Row style={{ flexWrap: 'wrap' }} gap={t.space.sm}>
          {we.sets.map((s, i) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`Set ${i + 1}${isDone(s) ? ', done, tap to edit' : ''}`}
              onPress={() => {
                setPicked({ weId: we.id, setId: s.id });
                setDraft(null);
              }}
              style={{
                minWidth: t.touch,
                height: 40,
                paddingHorizontal: t.space.sm,
                borderRadius: t.radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDone(s) ? t.colors.accent : t.colors.raised,
                borderWidth: s.id === current?.id ? 2 : 0,
                borderColor: t.colors.text,
              }}>
              <T kind="small" style={{ color: isDone(s) ? t.colors.onAccent : t.colors.text, fontWeight: '700' }}>
                {SET_TYPE_SHORT[s.setType] || i + 1}
              </T>
            </Pressable>
          ))}
        </Row>
        <T kind="small">
          {doneCount} of {we.sets.length} sets done
        </T>
      </Card>

      {current ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T kind="heading">
              {SET_TYPE_LABEL[current.setType]} {position + 1}
            </T>
            <Row gap={t.space.sm}>
              {isDone(current) ? <Badge label="Done" /> : null}
              <Button compact kind="quiet" label="Change type" onPress={() => mutate((ctx) => updateSet(ctx, current.id, { setType: NEXT_TYPE[current.setType] }))} />
            </Row>
          </Row>
          <T kind="muted">{lastAt ? `Last time: ${formatSet(ex.kind, lastAt)}` : 'First time logging this set.'}</T>
          <SetFields kind={ex.kind} value={value} showRpe onChange={(v) => setDraft({ setId: current.id, v })} />
          {error ? <T kind="small" style={{ color: t.colors.danger }}>{error}</T> : null}
          {isDone(current) ? (
            <Row>
              <Button label="Reopen" onPress={() => mutate((ctx) => updateSet(ctx, current.id, { completedAt: null }))} style={{ flex: 1 }} />
              <Button kind="primary" label="Save changes" onPress={() => {
                const problem = validateSet(ex.kind, { ...value, setType: current.setType });
                if (problem) return setError(problem);
                mutate((ctx) => updateSet(ctx, current.id, value));
                setDraft(null);
                setPicked(null);
              }} style={{ flex: 1 }} />
            </Row>
          ) : (
            <Button kind="primary" label="Log set" onPress={log} />
          )}
        </Card>
      ) : (
        <Card>
          <T kind="heading">All sets done</T>
          <T kind="muted">Add another set, or move on when you&apos;re ready.</T>
        </Card>
      )}

      <Row>
        <Button label="Add set" onPress={() => mutate((ctx) => addSet(ctx, we.id))} style={{ flex: 1 }} />
      </Row>
      <Row>
        <Button label="Previous" disabled={exIndex === 0} onPress={() => setExIndex(exIndex - 1)} style={{ flex: 1 }} />
        <Button label="Next exercise" disabled={exIndex >= exs.length - 1} onPress={() => setExIndex(exIndex + 1)} style={{ flex: 1 }} />
      </Row>
    </View>
  );
}
