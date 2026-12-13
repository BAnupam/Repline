import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { enqueueHealth } from '@/data/repos/health-outbox';
import { deleteMeal, getMeal, restoreMeal, saveMeal, updateJob, type MealWithItems } from '@/data/repos/meals';
import { useMutate, useQuery, useSettings } from '@/data/store';
import { canRetry, manualRetry } from '@/domain/ai/retry-policy';
import type { EstimateItem } from '@/domain/ai/schema';
import type { ValidatedItem } from '@/domain/ai/validate';
import { defaultMealType, isLocalDate, MealType, toIsoWithOffset, toLocalDate } from '@/domain/dates';
import { MealItem, scaleItem, setItemAmount, sumMacros } from '@/domain/nutrition';
import { useUndo } from '@/features/common/Undo';
import { estimateMeal, PROVIDERS } from '@/services/ai/provider';
import { readBase64, removeFile } from '@/services/images';
import { getApiKey } from '@/services/secrets';
import { Badge, Button, Card, Divider, Field, NumberField, Row, Screen, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

type DraftItem = MealItem & { key: string; kcalMismatch?: boolean };
const TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const LABEL: Record<MealType, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

let keySeq = 0;
const k = () => `i${++keySeq}`;
const fromEstimate = (i: ValidatedItem | EstimateItem): DraftItem => ({
  key: k(),
  name: i.name,
  amount: i.amount,
  unit: i.unit,
  kcal: i.kcal,
  proteinG: i.protein_g,
  carbsG: i.carbs_g,
  fatG: i.fat_g,
  assumption: i.assumption,
  kcalMismatch: 'kcalMismatch' in i ? i.kcalMismatch : false,
});
const toEstimate = (i: DraftItem): EstimateItem => ({ name: i.name, amount: i.amount, unit: i.unit, kcal: i.kcal, protein_g: i.proteinG, carbs_g: i.carbsG, fat_g: i.fatG, assumption: i.assumption ?? null });

function initialDraft(meal: MealWithItems | null, source: MealWithItems | null, manual: boolean) {
  if (source) return { items: source.items.map((i) => ({ ...i, key: k() })), fromAi: source.status === 'estimated', note: null as string | null, confidence: null as string | null };
  if (!meal) return { items: [] as DraftItem[], fromAi: false, note: null, confidence: null };
  if (meal.status === 'pending_estimate' && meal.job?.status === 'done' && meal.job.resultJson && !manual) {
    const est = JSON.parse(meal.job.resultJson) as { items: ValidatedItem[]; note: string | null; confidence: string };
    return { items: est.items.map(fromEstimate), fromAi: true, note: est.note, confidence: est.confidence };
  }
  return { items: meal.items.map((i) => ({ ...i, key: k() })), fromAi: meal.status === 'estimated', note: null, confidence: null };
}

export default function ReviewMeal() {
  const params = useLocalSearchParams<{ id: string; from?: string; date?: string; type?: string; manual?: string }>();
  const isDraft = params.id === 'draft';
  const meal = useQuery((ctx) => (isDraft ? null : getMeal(ctx, params.id)), [params.id, isDraft]);
  const source = useQuery((ctx) => (params.from ? getMeal(ctx, params.from) : null), [params.from]);
  if (!isDraft && !meal) return null;
  // Re-mount the editor when an estimate arrives so the draft picks it up.
  return <Editor key={`${meal?.id}:${meal?.job?.status}:${meal?.status}`} meal={meal} source={source} params={params} />;
}

function Editor({ meal, source, params }: { meal: MealWithItems | null; source: MealWithItems | null; params: { date?: string; type?: string; manual?: string } }) {
  const t = useTheme();
  const mutate = useMutate();
  const undo = useUndo();
  const settings = useSettings();
  const manual = params.manual === '1';
  const init = initialDraft(meal, source, manual);
  const [items, setItems] = useState<DraftItem[]>(init.items);
  const [fromAi, setFromAi] = useState(init.fromAi);
  const [note, setNote] = useState(init.note);
  const [mealType, setMealType] = useState<MealType>(meal?.mealType ?? ((TYPES as string[]).includes(params.type ?? '') ? (params.type as MealType) : defaultMealType(new Date())));
  const [adjust, setAdjust] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const date = meal?.localDate ?? (params.date && isLocalDate(params.date) ? params.date : toLocalDate(new Date()));
  const totals = sumMacros(items);
  const pending = meal?.status === 'pending_estimate';
  const waiting = pending && !manual && meal?.job && meal.job.status !== 'done';

  const update = (key: string, patch: Partial<DraftItem>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  const runAdjust = async () => {
    if (!adjust.trim()) return;
    setAdjusting(true);
    setError(null);
    const ai = settings.ai;
    let out: Awaited<ReturnType<typeof estimateMeal>>;
    try {
      // The photo may already be cleaned up; adjust from the text and current items then.
      const image = meal?.job?.requestImagePath ? await readBase64(meal.job.requestImagePath).catch(() => null) : null;
      out = await estimateMeal(ai.provider, await getApiKey(ai.provider), ai.model, { text: adjust.trim(), imageBase64Jpeg: image, mealType, currentItems: items.map(toEstimate) });
    } catch {
      setAdjusting(false);
      return setError('Could not reach the AI provider. Try again in a moment.');
    }
    setAdjusting(false);
    if (!out.ok) return setError(out.error.message);
    setItems(out.estimate.items.map(fromEstimate));
    setNote(out.estimate.note);
    setFromAi(true);
    setAdjust('');
  };

  const save = () => {
    const clean = items.filter((i) => i.name.trim());
    if (!clean.length) return setError('Add at least one item with a name.');
    if (clean.some((i) => ![i.amount, i.kcal, i.proteinG, i.carbsG, i.fatG].every((n) => Number.isFinite(n) && n >= 0))) return setError('Numbers must be zero or more.');
    const id = mutate((ctx) => {
      const savedId = saveMeal(ctx, {
        id: meal?.id ?? null,
        localDate: date,
        mealType,
        description: meal?.description ?? source?.description ?? null,
        thumbPath: meal ? undefined : (source?.thumbPath ?? null),
        items: clean,
        status: fromAi ? 'estimated' : 'manual',
        provider: fromAi ? settings.ai.provider : null,
        model: fromAi ? settings.ai.model || PROVIDERS[settings.ai.provider].defaultModel : null,
      });
      enqueueHealth(ctx, 'meal', savedId, 'upsert');
      return savedId;
    });
    removeFile(meal?.job?.requestImagePath);
    void id;
    router.back();
  };

  const remove = () => {
    if (!meal) return router.back();
    mutate((ctx) => {
      deleteMeal(ctx, meal.id);
      if (meal.hcRecordId) enqueueHealth(ctx, 'meal', meal.id, 'delete');
    });
    undo('Meal deleted', () =>
      mutate((ctx) => {
        restoreMeal(ctx, meal.id);
        if (meal.hcRecordId) enqueueHealth(ctx, 'meal', meal.id, 'upsert');
      }),
    );
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew(meal) ? 'New meal' : pending && !manual ? 'Review estimate' : pending ? 'Fill in meal' : 'Edit meal' }} />
      {meal?.thumbPath || source?.thumbPath ? <Image source={{ uri: (meal?.thumbPath ?? source?.thumbPath)! }} style={{ height: 160, borderRadius: t.radius.lg }} contentFit="cover" accessibilityLabel="Meal photo" /> : null}
      {meal?.description ? <T kind="muted">“{meal.description}”</T> : null}

      {waiting ? (
        <Card>
          {meal!.job!.status === 'failed' ? (
            <>
              <T kind="heading">Estimate failed</T>
              <T kind="muted">{meal!.job!.lastError}</T>
              <Row style={{ flexWrap: 'wrap' }}>
                {canRetry(meal!.loggedAt, new Date()) ? (
                  <Button
                    kind="primary"
                    label="Retry"
                    onPress={() =>
                      mutate((ctx) => {
                        const r = manualRetry(ctx.now());
                        updateJob(ctx, meal!.job!.id, { status: r.status, attempts: r.attempts, runAfter: toIsoWithOffset(r.runAfter), lastError: null });
                      })
                    }
                  />
                ) : null}
                <Button label="Fill in manually" onPress={() => router.setParams({ manual: '1' })} />
              </Row>
            </>
          ) : (
            <>
              <T kind="heading">Waiting for estimate</T>
              <T kind="muted">{meal!.job!.lastError ?? 'Repline will estimate this meal when it can. You can also fill it in by hand.'}</T>
              <Button label="Fill in manually" onPress={() => router.setParams({ manual: '1' })} />
            </>
          )}
        </Card>
      ) : (
        <>
          <Row style={{ flexWrap: 'wrap' }} gap={t.space.sm}>
            {TYPES.map((m) => (
              <Button key={m} compact kind={m === mealType ? 'primary' : 'secondary'} label={LABEL[m]} onPress={() => setMealType(m)} />
            ))}
          </Row>

          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T kind="metric">{Math.round(totals.kcal)} kcal</T>
              {init.confidence && fromAi ? <Badge tone="muted" label={`${init.confidence} confidence`} /> : null}
            </Row>
            <T kind="small">
              Protein {Math.round(totals.proteinG)} g · Carbs {Math.round(totals.carbsG)} g · Fat {Math.round(totals.fatG)} g
            </T>
            {note ? <T kind="muted">{note}</T> : null}
            <Row gap={t.space.sm}>
              <Button compact label="½ portion" onPress={() => setItems((l) => l.map((i) => scaleItem(i, 0.5)))} />
              <Button compact label="1.5×" onPress={() => setItems((l) => l.map((i) => scaleItem(i, 1.5)))} />
            </Row>
          </Card>

          {items.map((i, idx) => (
            <Card key={i.key}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T kind="eyebrow">Item {idx + 1}</T>
                <Row gap={t.space.sm}>
                  {i.kcalMismatch ? <Badge tone="danger" label="check kcal" /> : null}
                  <Button compact kind="danger" label="Remove" onPress={() => setItems((l) => l.filter((x) => x.key !== i.key))} />
                </Row>
              </Row>
              <Field label="Name" value={i.name} onChangeText={(v) => update(i.key, { name: v })} />
              {i.assumption ? <T kind="small">{i.assumption}</T> : null}
              <Row>
                <NumberField label="Amount" value={i.amount} onChange={(v) => setItems((l) => l.map((x) => (x.key === i.key ? setItemAmount(x, v ?? 0) : x)))} />
                <Field label="Unit" value={i.unit} onChangeText={(v) => update(i.key, { unit: v })} />
              </Row>
              <Row>
                <NumberField label="kcal" value={round1(i.kcal)} onChange={(v) => update(i.key, { kcal: v ?? 0, kcalMismatch: false })} />
                <NumberField label="Protein g" value={round1(i.proteinG)} onChange={(v) => update(i.key, { proteinG: v ?? 0 })} />
                <NumberField label="Carbs g" value={round1(i.carbsG)} onChange={(v) => update(i.key, { carbsG: v ?? 0 })} />
                <NumberField label="Fat g" value={round1(i.fatG)} onChange={(v) => update(i.key, { fatG: v ?? 0 })} />
              </Row>
            </Card>
          ))}
          <Button label="Add item" onPress={() => setItems((l) => [...l, { key: k(), name: '', amount: 1, unit: 'portion', kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, assumption: null }])} />

          {fromAi || items.length ? (
            <Card>
              <T kind="heading">Adjust</T>
              <Field label="Tell the estimate what to change" placeholder="e.g. add 1 tsp ghee, remove rice" value={adjust} onChangeText={setAdjust} />
              <Button label="Update estimate" busy={adjusting} disabled={!adjust.trim()} onPress={runAdjust} />
            </Card>
          ) : null}

          {error ? <T kind="small" style={{ color: t.colors.danger }}>{error}</T> : null}
          <Button kind="primary" label="Log meal" onPress={save} />
        </>
      )}
      {meal ? (
        <>
          <Divider />
          <Button
            kind="danger"
            label="Delete meal"
            onPress={() => Alert.alert('Delete meal?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove }])}
          />
        </>
      ) : null}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const isNew = (m: MealWithItems | null) => !m;
