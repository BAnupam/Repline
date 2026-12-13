/** Workout rules: kinds, "last time", planning from routines, volume. Pure functions only. */

export type SetType = 'normal' | 'warmup' | 'failure' | 'drop';
export type ExerciseKind = 'weight_reps' | 'bodyweight_reps' | 'duration' | 'distance_duration';

export interface SetValues {
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  rpe?: number | null;
  distanceM: number | null;
  durationS: number | null;
}

export interface LoggedSet extends SetValues {
  position: number;
  completedAt: string | null; // null = planned, not done
}

export const isDone = (s: { completedAt: string | null }) => s.completedAt !== null;

/**
 * A routine built from a workout (spec 0003): exercises in order that have a completed set,
 * with their completed sets as planned sets.
 */
export function routineFromWorkout(
  exercises: { exerciseId: string; sets: (SetValues & { completedAt: string | null })[] }[],
): { exerciseId: string; sets: SetValues[] }[] {
  return exercises
    .map((e) => ({
      exerciseId: e.exerciseId,
      sets: e.sets.filter(isDone).map((s) => ({ setType: s.setType, weightKg: s.weightKg, reps: s.reps, distanceM: s.distanceM, durationS: s.durationS })),
    }))
    .filter((e) => e.sets.length > 0);
}

/** Which fields a set of this kind records. */
export function fieldsFor(kind: ExerciseKind): ('weightKg' | 'reps' | 'distanceM' | 'durationS')[] {
  switch (kind) {
    case 'weight_reps':
      return ['weightKg', 'reps'];
    case 'bodyweight_reps':
      return ['reps'];
    case 'duration':
      return ['durationS'];
    case 'distance_duration':
      return ['distanceM', 'durationS'];
  }
}

/** Infer an exercise's kind from its recorded sets (Hevy import, spec §3.4). */
export function inferKind(sets: Pick<SetValues, 'weightKg' | 'reps' | 'distanceM' | 'durationS'>[]): ExerciseKind {
  const has = (k: 'weightKg' | 'reps' | 'distanceM' | 'durationS') => sets.some((s) => s[k] !== null && s[k] !== undefined && s[k]! > 0);
  if (has('weightKg')) return 'weight_reps';
  if (has('distanceM')) return 'distance_duration';
  if (has('reps')) return 'bodyweight_reps';
  if (has('durationS')) return 'duration';
  return 'weight_reps';
}

/** Volume = Σ weight × reps over completed sets. */
export function volumeKg(sets: (SetValues & { completedAt: string | null })[]): number {
  return sets.reduce((sum, s) => (isDone(s) && s.weightKg && s.reps ? sum + s.weightKg * s.reps : sum), 0);
}

/**
 * "Last time" for one exercise: the completed sets from the most recent completed workout
 * that contains it. `history` must be newest first; each entry is that workout's sets for the exercise.
 */
export function lastTimeSets(history: LoggedSet[][]): LoggedSet[] {
  for (const sets of history) {
    const done = sets.filter(isDone).sort((a, b) => a.position - b.position);
    if (done.length) return done;
  }
  return [];
}

/** The "last time" set for a given position: same position, else the last one done. */
export function lastTimeAt(last: LoggedSet[], position: number): LoggedSet | null {
  return last.find((s) => s.position === position) ?? null;
}

/**
 * Plan the sets for a new workout from a routine's planned sets (AC2):
 * each planned set takes last time's values at the same position, else the routine's values.
 */
export function planSets(routineSets: (SetValues & { position: number })[], last: LoggedSet[]): LoggedSet[] {
  return routineSets
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((planned, index) => {
      const prev = lastTimeAt(last, planned.position);
      const source = prev ?? planned;
      return {
        position: index,
        setType: planned.setType,
        weightKg: source.weightKg,
        reps: source.reps,
        rpe: null,
        distanceM: source.distanceM,
        durationS: source.durationS,
        completedAt: null,
      };
    });
}

/** After logging a set, carry its values into the next planned set (guided view). */
export function carryForward(done: SetValues, next: LoggedSet): LoggedSet {
  return isDone(next)
    ? next
    : { ...next, weightKg: done.weightKg, reps: done.reps, distanceM: done.distanceM, durationS: done.durationS, rpe: null };
}

export function validateSet(kind: ExerciseKind, s: SetValues): string | null {
  const num = (v: number | null | undefined) => v === null || v === undefined || (Number.isFinite(v) && v >= 0);
  if (![s.weightKg, s.reps, s.distanceM, s.durationS].every(num)) return 'Values must be zero or more.';
  if (s.weightKg !== null && s.weightKg > 1500) return 'Weight must be 1500 kg or less.';
  if (s.reps !== null && (!Number.isInteger(s.reps) || s.reps > 1000)) return 'Reps must be a whole number up to 1000.';
  if (s.rpe !== null && s.rpe !== undefined && (s.rpe < 1 || s.rpe > 10 || (s.rpe * 2) % 1 !== 0))
    return 'Effort (RPE) is 1–10 in steps of 0.5.';
  if ((kind === 'weight_reps' || kind === 'bodyweight_reps') && !s.reps) return 'Add reps for this set.';
  if (kind === 'duration' && !s.durationS) return 'Add a duration for this set.';
  if (kind === 'distance_duration' && !s.distanceM && !s.durationS) return 'Add a distance or duration.';
  return null;
}
