/** Full JSON export (AC10). Contains every journal table and settings, never an API key (keys live in SecureStore). */
import { Ctx, nowIso } from '../context';
import { setting, userTables } from '../schema';

export const EXPORT_FORMAT = 'repline-export';
export const EXPORT_VERSION = 1;

export function buildExport(ctx: Ctx, appVersion: string) {
  const tables: Record<string, unknown[]> = {};
  for (const [name, table] of Object.entries(userTables)) tables[name] = ctx.db.select().from(table).all();
  const settings = ctx.db.select().from(setting).all().map(({ key, value }) => ({ key, value }));
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, appVersion, exportedAt: nowIso(ctx), tables, settings };
}
