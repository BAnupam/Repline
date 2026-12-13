/**
 * Runs AI estimate jobs (spec §3.5): never accepts an estimate, only stores it for review.
 * Applies domain/ai/retry-policy to every failure.
 */
import type { Ctx } from '@/data/context';
import { getJob, getMeal, updateJob, type AiJobRow } from '@/data/repos/meals';
import { getSetting } from '@/data/repos/settings';
import { decideAfterError } from '@/domain/ai/retry-policy';
import { toIsoWithOffset } from '@/domain/dates';
import { readBase64 } from '@/services/images';
import { estimateMeal } from '@/services/ai/provider';
import { getApiKey } from '@/services/secrets';

export type RunResult = { status: 'done' } | { status: 'queued' | 'failed'; message: string };

const running = new Set<string>();

export async function runJob(ctx: Ctx, job: AiJobRow): Promise<RunResult> {
  if (running.has(job.id)) return { status: 'queued', message: 'Already running.' };
  running.add(job.id);
  try {
    const meal = getMeal(ctx, job.mealId);
    if (!meal || meal.deletedAt) return { status: 'failed', message: 'Meal was deleted.' };
    const ai = getSetting(ctx, 'ai');
    updateJob(ctx, job.id, { status: 'running' });
    const [apiKey, image] = await Promise.all([getApiKey(ai.provider), job.requestImagePath ? readBase64(job.requestImagePath) : Promise.resolve(null)]);
    const out = await estimateMeal(ai.provider, apiKey, ai.model, { text: job.requestText, imageBase64Jpeg: image, mealType: meal.mealType, currentItems: null });

    // The user may have deleted or saved the meal while we waited.
    const latest = getJob(ctx, job.id);
    if (!latest || latest.deletedAt) return { status: 'failed', message: 'Meal changed meanwhile.' };

    if (out.ok) {
      updateJob(ctx, job.id, { status: 'done', resultJson: JSON.stringify(out.estimate), lastError: null });
      return { status: 'done' };
    }
    const d = decideAfterError(job.attempts, out.error, ctx.now());
    if (d.status === 'queued') updateJob(ctx, job.id, { status: 'queued', attempts: d.attempts, runAfter: toIsoWithOffset(d.runAfter), lastError: d.lastError });
    else updateJob(ctx, job.id, { status: 'failed', attempts: d.attempts, lastError: d.lastError });
    return { status: d.status, message: d.lastError };
  } catch {
    // Never leave a job stuck in "running".
    const d = decideAfterError(job.attempts, { kind: 'transient', message: 'Something went wrong getting the estimate.' }, ctx.now());
    if (d.status === 'queued') updateJob(ctx, job.id, { status: 'queued', attempts: d.attempts, runAfter: toIsoWithOffset(d.runAfter), lastError: d.lastError });
    else updateJob(ctx, job.id, { status: 'failed', attempts: d.attempts, lastError: d.lastError });
    return { status: d.status, message: d.lastError };
  } finally {
    running.delete(job.id);
  }
}
