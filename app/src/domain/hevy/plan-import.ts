/**
 * Decide what a Hevy import will write (spec §3.4), given what the journal already holds.
 * Pure: the data layer executes the plan in one transaction.
 */
import { ExerciseKind, inferKind } from '../workout';
import type { HevyParseResult, HevyWorkout } from './parse';

export interface ExistingJournal {
  importKeys: Set<string>;
  exerciseNames: Map<string, ExerciseKind>; // name → kind, for hevy/custom exercises
  hevyRoutineNames: Set<string>;
}

export interface NewExercise {
  name: string;
  kind: ExerciseKind;
}

export interface RoutinePlan {
  name: string;
  fromWorkout: HevyWorkout; // most recent workout with this title
}

export interface ImportPlan {
  workouts: HevyWorkout[];
  skipped: number;
  failed: HevyParseResult['failed'];
  newExercises: NewExercise[];
  routines: RoutinePlan[];
}

export const MIN_WORKOUTS_FOR_ROUTINE = 2;

export function planImport(parsed: HevyParseResult, existing: ExistingJournal): ImportPlan {
  const workouts = parsed.workouts.filter((w) => !existing.importKeys.has(w.importKey));
  const skipped = parsed.workouts.length - workouts.length;

  // Exercises: exact name match, else create with a kind inferred from all its sets in the file.
  const setsByName = new Map<string, HevyWorkout['exercises'][number]['sets']>();
  for (const w of parsed.workouts)
    for (const ex of w.exercises) setsByName.set(ex.title, [...(setsByName.get(ex.title) ?? []), ...ex.sets]);
  const newExercises: NewExercise[] = [];
  for (const [name, sets] of setsByName) {
    if (!existing.exerciseNames.has(name)) newExercises.push({ name, kind: inferKind(sets) });
  }

  // Routines: titles seen on ≥ 2 workouts in the file, built from the most recent one.
  const byTitle = new Map<string, HevyWorkout[]>();
  for (const w of parsed.workouts) byTitle.set(w.title, [...(byTitle.get(w.title) ?? []), w]);
  const routines: RoutinePlan[] = [];
  for (const [name, list] of byTitle) {
    if (list.length < MIN_WORKOUTS_FOR_ROUTINE || existing.hevyRoutineNames.has(name)) continue;
    const latest = list.reduce((a, b) => (new Date(b.startedAt) > new Date(a.startedAt) ? b : a));
    routines.push({ name, fromWorkout: latest });
  }

  return { workouts, skipped, failed: parsed.failed, newExercises, routines };
}
