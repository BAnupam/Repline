import { router } from 'expo-router';

import { attentionMeals, updateJob } from '@/data/repos/meals';
import { useMutate, useQuery } from '@/data/store';
import { manualRetry } from '@/domain/ai/retry-policy';
import { toIsoWithOffset } from '@/domain/dates';
import { Button, Card, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

/** "Needs attention" (spec §3.5): failed or ready-to-review estimates from the last 24 h. */
export function AttentionStrip() {
  const t = useTheme();
  const mutate = useMutate();
  const meals = useQuery((ctx) => attentionMeals(ctx, toIsoWithOffset(new Date(ctx.now().getTime() - 24 * 3600_000))), []);
  if (!meals.length) return null;
  const failed = meals.filter((m) => m.job?.status === 'failed');
  const ready = meals.filter((m) => m.job?.status === 'done');
  return (
    <Card style={{ backgroundColor: t.colors.accentSoft, borderColor: t.colors.accent }}>
      <T kind="eyebrow">Needs attention</T>
      {ready.length ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="body" style={{ flex: 1 }}>
            {ready.length === 1 ? 'An estimate is ready to review' : `${ready.length} estimates are ready to review`}
          </T>
          <Button compact kind="primary" label="Review" onPress={() => router.push(`/meal/${ready[0].id}`)} />
        </Row>
      ) : null}
      {failed.length ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="body" style={{ flex: 1 }}>
            {failed.length === 1 ? '1 meal is waiting for an estimate' : `${failed.length} meals are waiting for an estimate`}
          </T>
          <Button
            compact
            label="Retry all"
            onPress={() =>
              mutate((ctx) => {
                const r = manualRetry(ctx.now());
                for (const m of failed) updateJob(ctx, m.job!.id, { status: r.status, attempts: r.attempts, runAfter: toIsoWithOffset(r.runAfter), lastError: null });
              })
            }
          />
        </Row>
      ) : null}
    </Card>
  );
}
