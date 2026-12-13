/**
 * Hevy "workouts" CSV export → workouts (spec §3.4). Runs entirely on the phone.
 * Header: title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,
 *         set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe
 */
import { toIsoWithOffset, toLocalDate } from '../dates';
import type { SetType, SetValues } from '../workout';

export const HEVY_HEADER = [
  'title', 'start_time', 'end_time', 'description', 'exercise_title', 'superset_id', 'exercise_notes',
  'set_index', 'set_type', 'weight_kg', 'reps', 'distance_km', 'duration_seconds', 'rpe',
] as const;

export interface HevySet extends SetValues {
  index: number;
}
export interface HevyExercise {
  title: string;
  notes: string | null;
  sets: HevySet[];
}
export interface HevyWorkout {
  importKey: string;
  title: string;
  startedAt: string; // ISO with local offset
  endedAt: string | null;
  localDate: string;
  notes: string | null;
  exercises: HevyExercise[];
}
export interface HevyParseResult {
  workouts: HevyWorkout[];
  failed: { title: string; startTime: string; reason: string }[];
}

export class HevyFormatError extends Error {}

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "Dec 8, 2026, 4:56 PM" in the phone's local time zone. Also accepts "8 Dec 2026, 16:56". */
export function parseHevyDate(s: string): Date | null {
  const t = s.trim();
  let m = t.match(/^([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})\s*([AaPp][Mm])?$/);
  let mon: string, day: number, year: number, hour: number, min: number, ampm: string | undefined;
  if (m) [, mon, day, year, hour, min, ampm] = [m[0], m[1], +m[2], +m[3], +m[4], +m[5], m[6]];
  else {
    m = t.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*,?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})\s*([AaPp][Mm])?$/);
    if (!m) return null;
    [, day, mon, year, hour, min, ampm] = [m[0], +m[1], m[2], +m[3], +m[4], +m[5], m[6]];
  }
  const month = MONTHS.indexOf(mon.toLowerCase());
  if (month < 0 || hour > 23 || min > 59) return null;
  if (ampm) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (ampm.toLowerCase() === 'pm' ? 12 : 0);
  }
  const d = new Date(year, month, day, hour, min, 0, 0);
  return d.getDate() === day ? d : null;
}

const num = (s: string): number | null => {
  if (s.trim() === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};

const mapSetType = (s: string): SetType =>
  s === 'warmup' || s === 'failure' ? s : s === 'dropset' || s === 'drop' ? 'drop' : 'normal';

export function parseHevyCsv(text: string): HevyParseResult {
  const rows = parseCsv(text);
  if (!rows.length) throw new HevyFormatError('The file is empty.');
  const header = rows[0].map((h) => h.trim());
  if (header.length !== HEVY_HEADER.length || HEVY_HEADER.some((h, i) => header[i] !== h)) {
    throw new HevyFormatError("This doesn't look like a Hevy workouts export. Nothing was imported.");
  }

  // Group by (title, start_time), preserving file order.
  const groups = new Map<string, string[][]>();
  for (const r of rows.slice(1)) {
    if (r.length !== HEVY_HEADER.length) continue;
    const key = `${r[0]}\u0000${r[1]}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  const result: HevyParseResult = { workouts: [], failed: [] };
  for (const group of groups.values()) {
    const [title, startTime, endTime, description] = group[0];
    try {
      const start = parseHevyDate(startTime);
      if (!start) throw new Error(`unreadable start time "${startTime}"`);
      const end = endTime.trim() ? parseHevyDate(endTime) : null;
      if (endTime.trim() && !end) throw new Error(`unreadable end time "${endTime}"`);
      const startedAt = toIsoWithOffset(start);

      const exercises: HevyExercise[] = [];
      for (const r of group) {
        const [, , , , exTitle, , exNotes, setIndex, setType, weight, reps, distKm, durS, rpe] = r;
        const values = [num(weight), num(reps), num(distKm), num(durS), num(rpe), num(setIndex)];
        if (values.some((v) => Number.isNaN(v))) throw new Error(`a number in "${exTitle}" couldn't be read`);
        const [w, rp, dk, ds, effort, idx] = values;
        let current = exercises[exercises.length - 1];
        if (!current || current.title !== exTitle) {
          current = { title: exTitle.trim(), notes: exNotes.trim() || null, sets: [] };
          exercises.push(current);
        }
        current.sets.push({
          index: idx ?? current.sets.length,
          setType: mapSetType(setType.trim().toLowerCase()),
          weightKg: w,
          reps: rp,
          rpe: effort,
          distanceM: dk === null ? null : Math.round(dk * 1000 * 10) / 10,
          durationS: ds,
        });
      }
      for (const ex of exercises) ex.sets.sort((a, b) => a.index - b.index);

      result.workouts.push({
        importKey: `hevy:${title}${startTime}`,
        title: title.trim(),
        startedAt,
        endedAt: end ? toIsoWithOffset(end) : null,
        localDate: toLocalDate(start),
        notes: description.trim() || null,
        exercises,
      });
    } catch (e) {
      result.failed.push({ title, startTime, reason: (e as Error).message });
    }
  }
  return result;
}
