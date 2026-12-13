/** Meal item maths. A meal's totals are always the sum of its items (spec §2). */

export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface MealItem extends Macros {
  name: string;
  amount: number;
  unit: string;
  assumption?: string | null;
}

export const ZERO: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (t, i) => ({ kcal: t.kcal + i.kcal, proteinG: t.proteinG + i.proteinG, carbsG: t.carbsG + i.carbsG, fatG: t.fatG + i.fatG }),
    { ...ZERO },
  );
}

/** Rounded for storage and display: whole kcal, one decimal for grams. */
export function roundMacros(m: Macros): Macros {
  const g = (v: number) => Math.round(v * 10) / 10;
  return { kcal: Math.round(m.kcal), proteinG: g(m.proteinG), carbsG: g(m.carbsG), fatG: g(m.fatG) };
}

/** Scale an item's amount and its macros together ("ate half", "a little more"). */
export function scaleItem<T extends MealItem>(item: T, factor: number): T {
  return {
    ...item,
    amount: Math.round(item.amount * factor * 100) / 100,
    kcal: item.kcal * factor,
    proteinG: item.proteinG * factor,
    carbsG: item.carbsG * factor,
    fatG: item.fatG * factor,
  };
}

/** Change an item's amount; macros follow proportionally. */
export function setItemAmount<T extends MealItem>(item: T, amount: number): T {
  if (!(item.amount > 0)) return { ...item, amount };
  return scaleItem(item, amount / item.amount);
}

/** kcal implied by macros (4/4/9). Used to flag AI items that don't add up. */
export const kcalFromMacros = (m: Omit<Macros, 'kcal'>) => 4 * m.proteinG + 4 * m.carbsG + 9 * m.fatG;

export function remaining(target: number | null | undefined, logged: number): { label: 'remaining' | 'above target'; value: number } | null {
  if (!target) return null;
  const diff = target - logged;
  return diff >= 0 ? { label: 'remaining', value: diff } : { label: 'above target', value: -diff };
}
