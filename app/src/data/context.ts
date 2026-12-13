/**
 * Repositories take a Ctx so the same code runs on expo-sqlite (app) and better-sqlite3 (tests).
 * Both Drizzle drivers are synchronous: repository functions are sync and use .all()/.get()/.run(),
 * and db.transaction() callbacks must stay synchronous (no await inside).
 */
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import { toIsoWithOffset } from '../domain/dates';
import type * as schema from './schema';

export type Db = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Conn = Db | Tx;

export interface Ctx {
  db: Db;
  newId: () => string;
  now: () => Date;
}

export const nowIso = (ctx: Pick<Ctx, 'now'>) => toIsoWithOffset(ctx.now());

/** created/updated stamps for a new row. */
export function stamps(ctx: Ctx) {
  const t = nowIso(ctx);
  return { id: ctx.newId(), createdAt: t, updatedAt: t, deletedAt: null };
}
