/** Meals, items, the AI estimate queue and recovery check-ins. */
import { and, asc, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';

import type { MealType } from '../../domain/dates';
import { MealItem, roundMacros, sumMacros } from '../../domain/nutrition';
import { Conn, Ctx, nowIso, stamps } from '../context';
import { aiJob, meal, mealItem, recovery } from '../schema';

export type MealRow = typeof meal.$inferSelect;
export type MealItemRow = typeof mealItem.$inferSelect;
export type AiJobRow = typeof aiJob.$inferSelect;

export interface MealWithItems extends MealRow {
  items: MealItemRow[];
  job: AiJobRow | null;
}

export function mealsForDate(ctx: Ctx, localDate: string): MealWithItems[] {
  const meals = ctx.db.select().from(meal).where(and(eq(meal.localDate, localDate), isNull(meal.deletedAt))).orderBy(asc(meal.loggedAt)).all();
  return attach(ctx, meals);
}

export function getMeal(ctx: Ctx, id: string): MealWithItems | null {
  const m = ctx.db.select().from(meal).where(eq(meal.id, id)).get();
  return m ? attach(ctx, [m])[0] : null;
}

function attach(ctx: Ctx, meals: MealRow[]): MealWithItems[] {
  if (!meals.length) return [];
  const ids = meals.map((m) => m.id);
  const items = ctx.db.select().from(mealItem).where(and(inArray(mealItem.mealId, ids), isNull(mealItem.deletedAt))).orderBy(asc(mealItem.position)).all();
  const jobs = ctx.db.select().from(aiJob).where(and(inArray(aiJob.mealId, ids), isNull(aiJob.deletedAt))).all();
  return meals.map((m) => ({ ...m, items: items.filter((i) => i.mealId === m.id), job: jobs.find((j) => j.mealId === m.id) ?? null }));
}

/** Create a meal waiting for an AI estimate, with its queued job. */
export function createPendingMeal(
  ctx: Ctx,
  opts: { localDate: string; mealType: MealType; description: string | null; thumbPath: string | null; requestImagePath: string | null; provider: string; model: string },
): string {
  const t = nowIso(ctx);
  const m = {
    ...stamps(ctx),
    localDate: opts.localDate,
    mealType: opts.mealType,
    loggedAt: t,
    description: opts.description,
    thumbPath: opts.thumbPath,
    status: 'pending_estimate' as const,
    kcal: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    aiProvider: opts.provider,
    aiModel: opts.model,
    hcRecordId: null,
  };
  ctx.db.transaction((tx) => {
    tx.insert(meal).values(m).run();
    tx.insert(aiJob)
      .values({ ...stamps(ctx), mealId: m.id, status: 'queued', attempts: 0, runAfter: t, lastError: null, requestText: opts.description, requestImagePath: opts.requestImagePath, resultJson: null })
      .run();
  });
  return m.id;
}

function replaceItems(ctx: Ctx, tx: Conn, mealId: string, items: MealItem[]) {
  const t = nowIso(ctx);
  tx.update(mealItem).set({ deletedAt: t, updatedAt: t }).where(and(eq(mealItem.mealId, mealId), isNull(mealItem.deletedAt))).run();
  if (items.length)
    tx.insert(mealItem)
      .values(
        items.map((it, i) => ({
          ...stamps(ctx),
          mealId,
          position: i,
          name: it.name,
          amount: it.amount,
          unit: it.unit,
          ...roundMacros(it),
          assumption: it.assumption ?? null,
        })),
      )
      .run();
  const totals = roundMacros(sumMacros(items));
  return totals;
}

/** Save a reviewed (or manual) meal. Totals = sum of items. Clears any AI job. */
export function saveMeal(
  ctx: Ctx,
  opts: { id: string | null; localDate: string; mealType: MealType; description: string | null; thumbPath?: string | null; items: MealItem[]; status: 'estimated' | 'manual'; provider?: string | null; model?: string | null },
): string {
  const t = nowIso(ctx);
  let id = opts.id ?? '';
  ctx.db.transaction((tx) => {
    if (!opts.id) {
      const row = {
        ...stamps(ctx),
        localDate: opts.localDate,
        mealType: opts.mealType,
        loggedAt: t,
        description: opts.description,
        thumbPath: opts.thumbPath ?? null,
        status: opts.status,
        aiProvider: opts.provider ?? null,
        aiModel: opts.model ?? null,
        hcRecordId: null,
      };
      tx.insert(meal).values(row).run();
      id = row.id;
    }
    const totals = replaceItems(ctx, tx, id, opts.items);
    tx.update(meal)
      .set({ localDate: opts.localDate, mealType: opts.mealType, description: opts.description, status: opts.status, ...totals, updatedAt: t, ...(opts.thumbPath !== undefined ? { thumbPath: opts.thumbPath } : {}) })
      .where(eq(meal.id, id))
      .run();
    tx.update(aiJob).set({ status: 'done', deletedAt: t, updatedAt: t, resultJson: null }).where(and(eq(aiJob.mealId, id), isNull(aiJob.deletedAt))).run();
  });
  return id;
}

export function deleteMeal(ctx: Ctx, id: string) {
  const t = nowIso(ctx);
  ctx.db.transaction((tx) => {
    tx.update(meal).set({ deletedAt: t, updatedAt: t }).where(eq(meal.id, id)).run();
    tx.update(aiJob).set({ deletedAt: t, updatedAt: t }).where(eq(aiJob.mealId, id)).run();
  });
}

export function setMealHcRecord(ctx: Ctx, id: string, hcRecordId: string | null) {
  ctx.db.update(meal).set({ hcRecordId, updatedAt: nowIso(ctx) }).where(eq(meal.id, id)).run();
}

/** Recent distinct meals to log again ("usuals"): by description/first item, newest first. */
export function recentMeals(ctx: Ctx, limit = 8): MealWithItems[] {
  const rows = ctx.db
    .select()
    .from(meal)
    .where(and(isNull(meal.deletedAt), inArray(meal.status, ['estimated', 'manual'])))
    .orderBy(desc(meal.loggedAt))
    .limit(60)
    .all();
  const withItems = attach(ctx, rows);
  const seen = new Set<string>();
  const out: MealWithItems[] = [];
  for (const m of withItems) {
    const key = m.items.map((i) => i.name.toLowerCase()).sort().join('|');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(m);
    if (out.length >= limit) break;
  }
  return out;
}

export function dayTotals(ctx: Ctx, localDate: string) {
  const r = ctx.db
    .select({
      kcal: sql<number>`coalesce(sum(${meal.kcal}), 0)`,
      proteinG: sql<number>`coalesce(sum(${meal.proteinG}), 0)`,
      carbsG: sql<number>`coalesce(sum(${meal.carbsG}), 0)`,
      fatG: sql<number>`coalesce(sum(${meal.fatG}), 0)`,
    })
    .from(meal)
    .where(and(eq(meal.localDate, localDate), isNull(meal.deletedAt), inArray(meal.status, ['estimated', 'manual'])))
    .get();
  return r ?? { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
}

// ---------- AI job queue ----------

export function dueJobs(ctx: Ctx, now: Date): AiJobRow[] {
  return ctx.db
    .select()
    .from(aiJob)
    .where(and(eq(aiJob.status, 'queued'), isNull(aiJob.deletedAt)))
    .all()
    // Compare as instants: stored offsets can differ if the phone changed time zone.
    .filter((j) => new Date(j.runAfter) <= now)
    .sort((a, b) => new Date(a.runAfter).getTime() - new Date(b.runAfter).getTime());
}

export function nextJobTime(ctx: Ctx): Date | null {
  const rows = ctx.db.select({ r: aiJob.runAfter }).from(aiJob).where(and(eq(aiJob.status, 'queued'), isNull(aiJob.deletedAt))).all();
  if (!rows.length) return null;
  return new Date(Math.min(...rows.map((r) => new Date(r.r).getTime())));
}

export function updateJob(ctx: Ctx, id: string, patch: Partial<Pick<AiJobRow, 'status' | 'attempts' | 'runAfter' | 'lastError' | 'resultJson'>>) {
  ctx.db.update(aiJob).set({ ...patch, updatedAt: nowIso(ctx) }).where(eq(aiJob.id, id)).run();
}

/** Jobs that crashed mid-run (app killed) go back to the queue at start-up. */
export function requeueRunning(ctx: Ctx) {
  ctx.db.update(aiJob).set({ status: 'queued', updatedAt: nowIso(ctx) }).where(and(eq(aiJob.status, 'running'), isNull(aiJob.deletedAt))).run();
}

/** Meals needing attention: estimate ready for review, or failed. */
export function attentionMeals(ctx: Ctx, sinceIso: string): MealWithItems[] {
  const rows = ctx.db
    .select({ m: meal })
    .from(meal)
    .innerJoin(aiJob, eq(aiJob.mealId, meal.id))
    .where(and(isNull(meal.deletedAt), isNull(aiJob.deletedAt), eq(meal.status, 'pending_estimate'), gte(meal.loggedAt, sinceIso), inArray(aiJob.status, ['failed', 'done'])))
    .all()
    .map((r) => r.m);
  return attach(ctx, rows);
}

export function pendingMealCount(ctx: Ctx): number {
  return ctx.db.select({ id: meal.id }).from(meal).where(and(isNull(meal.deletedAt), eq(meal.status, 'pending_estimate'))).all().length;
}

// ---------- recovery ----------

export type RecoveryRow = typeof recovery.$inferSelect;

export function getRecovery(ctx: Ctx, localDate: string): RecoveryRow | undefined {
  return ctx.db.select().from(recovery).where(and(eq(recovery.localDate, localDate), isNull(recovery.deletedAt))).get();
}

export function saveRecovery(ctx: Ctx, localDate: string, values: { sleepH: number | null; waterL: number | null; energy: number | null; notes: string | null }) {
  const t = nowIso(ctx);
  const existing = ctx.db.select().from(recovery).where(eq(recovery.localDate, localDate)).get();
  if (existing) ctx.db.update(recovery).set({ ...values, updatedAt: t, deletedAt: null }).where(eq(recovery.localDate, localDate)).run();
  else ctx.db.insert(recovery).values({ localDate, id: ctx.newId(), createdAt: t, updatedAt: t, deletedAt: null, ...values }).run();
}

export function restoreMeal(ctx: Ctx, id: string) {
  const t = nowIso(ctx);
  ctx.db.update(meal).set({ deletedAt: null, updatedAt: t }).where(eq(meal.id, id)).run();
}

export function getJob(ctx: Ctx, id: string): AiJobRow | undefined {
  return ctx.db.select().from(aiJob).where(eq(aiJob.id, id)).get();
}

/** Recent activity for Today: latest meals across all dates. */
export function latestMeals(ctx: Ctx, limit = 10): MealRow[] {
  return ctx.db.select().from(meal).where(isNull(meal.deletedAt)).orderBy(desc(meal.loggedAt)).limit(limit).all();
}

export function latestRecovery(ctx: Ctx, limit = 10): RecoveryRow[] {
  return ctx.db.select().from(recovery).where(isNull(recovery.deletedAt)).orderBy(desc(recovery.updatedAt)).limit(limit).all();
}
