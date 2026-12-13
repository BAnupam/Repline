/** Pending Health Connect writes (spec §3.7: failures never block logging; retried on next launch). */
import { and, asc, eq } from 'drizzle-orm';

import { Ctx, nowIso } from '../context';
import { hcOutbox } from '../schema';
import { getSetting } from './settings';

export type HcKind = 'workout' | 'meal';
export type HcOutboxRow = typeof hcOutbox.$inferSelect;

/** Queue a write when Health Connect is on. One pending entry per entity; the latest op wins. */
export function enqueueHealth(ctx: Ctx, kind: HcKind, entityId: string, op: 'upsert' | 'delete') {
  if (!getSetting(ctx, 'healthConnect').enabled) return;
  ctx.db.delete(hcOutbox).where(and(eq(hcOutbox.kind, kind), eq(hcOutbox.entityId, entityId))).run();
  ctx.db.insert(hcOutbox).values({ id: ctx.newId(), kind, entityId, op, lastError: null, createdAt: nowIso(ctx) }).run();
}

export function pendingHealth(ctx: Ctx): HcOutboxRow[] {
  return ctx.db.select().from(hcOutbox).orderBy(asc(hcOutbox.createdAt)).all();
}

export function clearHealth(ctx: Ctx, id: string) {
  ctx.db.delete(hcOutbox).where(eq(hcOutbox.id, id)).run();
}

export function failHealth(ctx: Ctx, id: string, error: string) {
  ctx.db.update(hcOutbox).set({ lastError: error }).where(eq(hcOutbox.id, id)).run();
}
