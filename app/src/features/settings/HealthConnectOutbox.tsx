/** Flushes pending Health Connect writes at launch and when the app returns to the foreground (spec §3.7). */
import { useEffect } from 'react';
import { AppState } from 'react-native';

import type { Ctx } from '@/data/context';
import { getExercises } from '@/data/repos/exercises';
import { clearHealth, failHealth, pendingHealth } from '@/data/repos/health-outbox';
import { getMeal, setMealHcRecord } from '@/data/repos/meals';
import { getSetting, setSetting } from '@/data/repos/settings';
import { getWorkoutDetail, setWorkoutHcRecord } from '@/data/repos/workouts';
import { useCtx, useRefresh } from '@/data/store';
import { hcDelete, hcHasPermissions, hcStatus, hcUpsertNutrition, hcUpsertSession } from '@/services/healthconnect';

let flushing = false;

/** Returns true when anything was attempted (so screens refresh). */
export async function flushHealthOutbox(ctx: Ctx): Promise<boolean> {
  if (flushing || !getSetting(ctx, 'healthConnect').enabled) return false;
  flushing = true;
  let lastError: string | null = null;
  try {
    const items = pendingHealth(ctx);
    if (!items.length) return false;
    if ((await hcStatus()) !== 'available' || !(await hcHasPermissions())) {
      lastError = 'Health Connect is unavailable or permission is missing.';
      return true;
    }
    for (const item of items) {
      try {
        if (item.kind === 'workout') {
          const d = getWorkoutDetail(ctx, item.entityId);
          const gone = !d || d.workout.deletedAt || d.workout.status !== 'completed';
          if (item.op === 'delete' || gone) {
            await hcDelete('exercise', [item.entityId]);
            if (d) setWorkoutHcRecord(ctx, item.entityId, null);
          } else if (d.workout.source === 'app' && d.workout.endedAt) {
            const kinds = [...getExercises(ctx, d.exercises.map((e) => e.exerciseId)).values()].map((e) => e.kind);
            const cardioOnly = kinds.length > 0 && kinds.every((k) => k === 'duration' || k === 'distance_duration');
            await hcUpsertSession({
              clientRecordId: item.entityId,
              title: d.workout.title,
              startTime: d.workout.startedAt,
              endTime: d.workout.endedAt,
              exerciseType: cardioOnly ? 'other' : 'strength_training',
              notes: d.workout.notes,
            });
            setWorkoutHcRecord(ctx, item.entityId, item.entityId);
          }
        } else {
          const m = getMeal(ctx, item.entityId);
          const gone = !m || m.deletedAt || m.status === 'pending_estimate';
          if (item.op === 'delete' || gone) {
            await hcDelete('nutrition', [item.entityId]);
            if (m) setMealHcRecord(ctx, item.entityId, null);
          } else {
            const end = new Date(new Date(m.loggedAt).getTime() + 60_000).toISOString();
            await hcUpsertNutrition({
              clientRecordId: item.entityId,
              name: (m.items.map((i) => i.name).join(', ') || m.description || 'Meal').slice(0, 100),
              startTime: m.loggedAt,
              endTime: end,
              mealType: m.mealType,
              energyKcal: m.kcal,
              proteinG: m.proteinG,
              carbsG: m.carbsG,
              fatG: m.fatG,
            });
            setMealHcRecord(ctx, item.entityId, item.entityId);
          }
        }
        clearHealth(ctx, item.id);
      } catch (e) {
        lastError = (e as Error).message || 'Health Connect write failed.';
        failHealth(ctx, item.id, lastError);
      }
    }
    return true;
  } finally {
    const hc = getSetting(ctx, 'healthConnect');
    if (hc.lastError !== lastError) setSetting(ctx, 'healthConnect', { ...hc, lastError });
    flushing = false;
  }
}

export function HealthConnectOutbox() {
  const ctx = useCtx();
  const refresh = useRefresh();
  useEffect(() => {
    const run = () => flushHealthOutbox(ctx).then((changed) => changed && refresh(), () => {});
    run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    const poll = setInterval(run, 30_000);
    return () => {
      sub.remove();
      clearInterval(poll);
    };
  }, [ctx, refresh]);
  return null;
}
