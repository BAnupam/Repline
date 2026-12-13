import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';

import { enqueueHealth } from '@/data/repos/health-outbox';
import { deleteMeal, restoreMeal, updateJob, type MealWithItems } from '@/data/repos/meals';
import { useMutate } from '@/data/store';
import { canRetry, manualRetry } from '@/domain/ai/retry-policy';
import { toIsoWithOffset } from '@/domain/dates';
import { useUndo } from '@/features/common/Undo';
import { Badge, Button, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

export function mealTitle(m: MealWithItems): string {
  if (m.items.length) return m.items.map((i) => i.name).join(', ');
  return m.description || 'Photo meal';
}

export function MealRow({ meal }: { meal: MealWithItems }) {
  const t = useTheme();
  const mutate = useMutate();
  const undo = useUndo();
  const job = meal.job;
  const pending = meal.status === 'pending_estimate';
  const failed = pending && job?.status === 'failed';
  const ready = pending && job?.status === 'done';
  const retryable = failed && canRetry(meal.loggedAt, new Date());

  const remove = () => {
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
  };

  return (
    <View style={{ gap: t.space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${mealTitle(meal)}, ${Math.round(meal.kcal)} kcal. Open`}
        onPress={() => router.push(`/meal/${meal.id}`)}
        onLongPress={() => Alert.alert('Delete meal?', mealTitle(meal), [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove }])}
        style={{ flexDirection: 'row', gap: t.space.md, alignItems: 'center', minHeight: t.touch }}>
        {meal.thumbPath ? (
          <Image source={{ uri: meal.thumbPath }} style={{ width: 52, height: 52, borderRadius: t.radius.sm, backgroundColor: t.colors.raised }} accessibilityIgnoresInvertColors />
        ) : (
          <View style={{ width: 52, height: 52, borderRadius: t.radius.sm, backgroundColor: t.colors.raised }} />
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <T kind="body" numberOfLines={2} style={{ fontWeight: '600' }}>
            {mealTitle(meal)}
          </T>
          {pending ? (
            failed ? (
              <T kind="small" style={{ color: t.colors.danger }}>
                Estimate failed: {job?.lastError ?? 'unknown reason'}
              </T>
            ) : ready ? (
              <Badge label="Estimate ready, review" />
            ) : (
              <Badge tone="muted" label="Waiting for estimate" />
            )
          ) : (
            <T kind="small">
              {Math.round(meal.kcal)} kcal · P {Math.round(meal.proteinG)} · C {Math.round(meal.carbsG)} · F {Math.round(meal.fatG)}
            </T>
          )}
        </View>
      </Pressable>
      {failed ? (
        <Row gap={t.space.sm} style={{ flexWrap: 'wrap' }}>
          {retryable ? (
            <Button
              compact
              kind="primary"
              label="Retry"
              onPress={() =>
                mutate((ctx) => {
                  const r = manualRetry(ctx.now());
                  updateJob(ctx, job!.id, { status: r.status, attempts: r.attempts, runAfter: toIsoWithOffset(r.runAfter), lastError: null });
                })
              }
            />
          ) : null}
          <Button compact label="Fill in manually" onPress={() => router.push(`/meal/${meal.id}?manual=1`)} />
          <Button compact kind="danger" label="Delete" onPress={remove} />
        </Row>
      ) : null}
    </View>
  );
}
