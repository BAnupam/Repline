/** Test-only: a fresh in-memory database with the real migrations, on better-sqlite3. */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';

import type { Ctx, Db } from './context';
import * as schema from './schema';

export function makeTestCtx(start = new Date(2026, 11, 13, 18, 0, 0)): Ctx & { advance: (seconds: number) => void; raw: Database.Database } {
  const raw = new Database(':memory:');
  raw.pragma('foreign_keys = ON');
  const db = drizzle(raw, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, 'migrations') });
  let n = 0;
  let now = start.getTime();
  return {
    db: db as unknown as Db,
    raw,
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    now: () => new Date(now),
    advance: (s) => {
      now += s * 1000;
    },
  };
}
