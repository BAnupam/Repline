/** Validate whatever a provider returned against the estimate contract (spec §3.6, AC7). */
import { kcalFromMacros } from '../nutrition';
import type { Confidence, EstimateItem, MealEstimate } from './schema';

export interface ValidatedItem extends EstimateItem {
  /** kcal is more than ±35 % away from 4P + 4C + 9F: shown as a warning badge, not rejected. */
  kcalMismatch: boolean;
}
export type ValidationResult =
  | { ok: true; estimate: MealEstimate & { items: ValidatedItem[] } }
  | { ok: false; error: string };

const CONFIDENCE: Confidence[] = ['low', 'medium', 'high'];
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export function parseJsonLoose(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  return JSON.parse(trimmed);
}

export function validateEstimate(raw: unknown): ValidationResult {
  const fail = (error: string): ValidationResult => ({ ok: false, error: `The estimate couldn't be read (${error}).` });
  if (typeof raw === 'string') {
    try {
      raw = parseJsonLoose(raw);
    } catch {
      return fail('not JSON');
    }
  }
  if (!raw || typeof raw !== 'object') return fail('not an object');
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.items)) return fail('no items');
  if (r.items.length > 30) return fail('too many items');

  const items: ValidatedItem[] = [];
  for (const it of r.items as Record<string, unknown>[]) {
    if (!it || typeof it !== 'object') return fail('bad item');
    const name = typeof it.name === 'string' ? it.name.trim() : '';
    if (!name || name.length > 80) return fail('item name missing or too long');
    if (![it.amount, it.kcal, it.protein_g, it.carbs_g, it.fat_g].every(isNum)) return fail(`numbers missing for "${name}"`);
    const kcal = it.kcal as number;
    if (kcal > 5000) return fail(`kcal too high for "${name}"`);
    const implied = kcalFromMacros({ proteinG: it.protein_g as number, carbsG: it.carbs_g as number, fatG: it.fat_g as number });
    const kcalMismatch = Math.max(kcal, implied) > 20 && Math.abs(kcal - implied) > 0.35 * Math.max(kcal, implied);
    items.push({
      name,
      amount: it.amount as number,
      unit: typeof it.unit === 'string' && it.unit.trim() ? it.unit.trim().slice(0, 20) : 'portion',
      kcal,
      protein_g: it.protein_g as number,
      carbs_g: it.carbs_g as number,
      fat_g: it.fat_g as number,
      assumption: typeof it.assumption === 'string' && it.assumption.trim() ? it.assumption.trim().slice(0, 120) : null,
      kcalMismatch,
    });
  }
  const confidence = CONFIDENCE.includes(r.confidence as Confidence) ? (r.confidence as Confidence) : 'low';
  const note = typeof r.note === 'string' && r.note.trim() ? r.note.trim().slice(0, 200) : null;
  if (!items.length && !note) return fail('no food found');
  return { ok: true, estimate: { items, confidence, note } };
}
