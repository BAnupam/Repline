import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { getRecovery, saveRecovery } from '@/data/repos/meals';
import { useMutate, useQuery } from '@/data/store';
import { isLocalDate, toLocalDate } from '@/domain/dates';
import { formatDay } from '@/features/common/DateHeader';
import { Button, Card, Field, NumberField, Row, Screen, T } from '@/ui/primitives';

/** One check-in per date; editing replaces it (spec §3.1). */
export default function CheckIn() {
  const { date: param } = useLocalSearchParams<{ date: string }>();
  const today = toLocalDate(new Date());
  const date = isLocalDate(param) && param <= today ? param : today;
  const mutate = useMutate();
  const existing = useQuery((ctx) => getRecovery(ctx, date), [date]);
  const [sleepH, setSleep] = useState<number | null>(existing?.sleepH ?? null);
  const [waterL, setWater] = useState<number | null>(existing?.waterL ?? null);
  const [energy, setEnergy] = useState<number | null>(existing?.energy ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const valid = (sleepH === null || (sleepH >= 0 && sleepH <= 24)) && (waterL === null || (waterL >= 0 && waterL <= 15));

  return (
    <Screen>
      <T kind="eyebrow">{formatDay(date, today)}</T>
      <T kind="title">How are you feeling?</T>
      <Card>
        <Row>
          <NumberField label="Sleep (hours)" value={sleepH} onChange={setSleep} />
          <NumberField label="Water (litres)" value={waterL} onChange={setWater} />
        </Row>
        <T kind="small">Energy</T>
        <Row gap={8}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Button key={n} compact kind={energy === n ? 'primary' : 'secondary'} label={String(n)} accessibilityLabel={`Energy ${n} of 5`} onPress={() => setEnergy(energy === n ? null : n)} style={{ flex: 1 }} />
          ))}
        </Row>
        <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
      </Card>
      {!valid ? <T kind="small">Sleep is 0–24 h and water 0–15 L.</T> : null}
      <Button
        kind="primary"
        label="Save check-in"
        disabled={!valid}
        onPress={() => {
          mutate((ctx) => saveRecovery(ctx, date, { sleepH, waterL, energy, notes: notes.trim() || null }));
          router.back();
        }}
      />
    </Screen>
  );
}
