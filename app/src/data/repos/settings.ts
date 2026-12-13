import { eq } from 'drizzle-orm';

import { Ctx, nowIso } from '../context';
import { setting } from '../schema';

export interface Settings {
  deviceId: string | null;
  targets: { kcal: number | null; proteinG: number | null; carbsG: number | null; fatG: number | null };
  appearance: { scheme: 'system' | 'light' | 'dark'; accent: 'peach' | 'sage' | 'lavender' | 'sky' | 'rose' };
  workout: { view: 'guided' | 'table'; restChime: boolean };
  ai: { provider: 'gemini' | 'openai' | 'anthropic'; model: string | null };
  healthConnect: { enabled: boolean; lastError: string | null };
}

export const DEFAULT_SETTINGS: Settings = {
  deviceId: null,
  targets: { kcal: null, proteinG: null, carbsG: null, fatG: null },
  appearance: { scheme: 'system', accent: 'peach' },
  workout: { view: 'guided', restChime: false },
  ai: { provider: 'gemini', model: null },
  healthConnect: { enabled: false, lastError: null },
};

export function getSetting<K extends keyof Settings>(ctx: Ctx, key: K): Settings[K] {
  const row = ctx.db.select().from(setting).where(eq(setting.key, key)).get();
  if (!row) return DEFAULT_SETTINGS[key];
  const def = DEFAULT_SETTINGS[key];
  return (def && typeof def === 'object' ? { ...def, ...(row.value as object) } : row.value) as Settings[K];
}

export function setSetting<K extends keyof Settings>(ctx: Ctx, key: K, value: Settings[K]) {
  const updatedAt = nowIso(ctx);
  ctx.db.insert(setting).values({ key, value, updatedAt }).onConflictDoUpdate({ target: setting.key, set: { value, updatedAt } }).run();
}

export function getAllSettings(ctx: Ctx): Settings {
  const out = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) (out as Record<string, unknown>)[k] = getSetting(ctx, k);
  return out;
}

/** One stable id per install, used by the 0002 sync. */
export function ensureDeviceId(ctx: Ctx): string {
  const existing = getSetting(ctx, 'deviceId');
  if (existing) return existing;
  const id = ctx.newId();
  setSetting(ctx, 'deviceId', id);
  return id;
}
