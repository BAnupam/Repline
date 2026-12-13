/** The app's single SQLite connection (on-device). */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as Crypto from 'expo-crypto';
import { openDatabaseSync } from 'expo-sqlite';

import type { Ctx, Db } from './context';
import * as schema from './schema';

const sqlite = openDatabaseSync('repline.db');
sqlite.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export const db = drizzle(sqlite, { schema });

export const appCtx: Ctx = {
  db: db as unknown as Db,
  newId: () => Crypto.randomUUID(),
  now: () => new Date(),
};
