/**
 * Local-date helpers. A journal "day" is always the phone's local calendar date.
 * Never derive a day from toISOString(): that is UTC and shifts entries across midnight.
 */

export type LocalDate = string; // YYYY-MM-DD

const pad = (n: number, width = 2) => String(Math.trunc(Math.abs(n))).padStart(width, '0');

export function toLocalDate(d: Date): LocalDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Midday on that local date, so DST shifts never move it to another day. */
export function fromLocalDate(s: LocalDate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(s: LocalDate, days: number): LocalDate {
  const d = fromLocalDate(s);
  d.setDate(d.getDate() + days);
  return toLocalDate(d);
}

export function isLocalDate(s: string): s is LocalDate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toLocalDate(fromLocalDate(s)) === s;
}

/** ISO-8601 timestamp with the local UTC offset, e.g. 2026-12-13T23:50:00.000+05:30. */
export function toIsoWithOffset(d: Date): string {
  const offsetMin = -d.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  return (
    `${toLocalDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}` +
    `${sign}${pad(offsetMin / 60)}:${pad(offsetMin % 60)}`
  );
}

export function hoursBetween(fromIso: string, to: Date): number {
  return (to.getTime() - new Date(fromIso).getTime()) / 3_600_000;
}

export function secondsBetween(fromIso: string, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - new Date(fromIso).getTime()) / 1000));
}

/** "03:07" style clock for elapsed seconds. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** Spec §3.5 default: <11 breakfast, 11–16 lunch, 16–18 snack, ≥18 dinner. */
export function defaultMealType(d: Date): MealType {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 18) return 'snack';
  return 'dinner';
}
