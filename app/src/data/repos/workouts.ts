/** Workouts, their exercises and sets. Soft delete everywhere. */
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne } from 'drizzle-orm';

import { lastTimeSets, LoggedSet, planSets, routineFromWorkout, SetValues } from '../../domain/workout';
import { Conn, Ctx, nowIso, stamps } from '../context';
import { routine, routineExercise, routineSet, workout, workoutExercise, workoutSet } from '../schema';

export type WorkoutRow = typeof workout.$inferSelect;
export type WorkoutExerciseRow = typeof workoutExercise.$inferSelect;
export type WorkoutSetRow = typeof workoutSet.$inferSelect;

export interface WorkoutDetail {
  workout: WorkoutRow;
  exercises: (WorkoutExerciseRow & { sets: WorkoutSetRow[] })[];
}

export function getActiveWorkout(ctx: Ctx): WorkoutRow | undefined {
  return ctx.db.select().from(workout).where(and(eq(workout.status, 'active'), isNull(workout.deletedAt))).get();
}

export function getWorkoutDetail(ctx: Ctx, id: string): WorkoutDetail | null {
  const w = ctx.db.select().from(workout).where(eq(workout.id, id)).get();
  if (!w) return null;
  const exs = ctx.db
    .select()
    .from(workoutExercise)
    .where(and(eq(workoutExercise.workoutId, id), isNull(workoutExercise.deletedAt)))
    .orderBy(asc(workoutExercise.position))
    .all();
  const sets = exs.length
    ? ctx.db
        .select()
        .from(workoutSet)
        .where(and(inArray(workoutSet.workoutExerciseId, exs.map((e) => e.id)), isNull(workoutSet.deletedAt)))
        .orderBy(asc(workoutSet.position))
        .all()
    : [];
  return { workout: w, exercises: exs.map((e) => ({ ...e, sets: sets.filter((s) => s.workoutExerciseId === e.id) })) };
}

/** Completed sets of an exercise, per completed workout, newest first (for "last time"). */
export function exerciseHistory(ctx: Ctx, exerciseId: string, excludeWorkoutId?: string, limit = 10): LoggedSet[][] {
  const rows = ctx.db
    .select({ weId: workoutExercise.id, startedAt: workout.startedAt })
    .from(workoutExercise)
    .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .where(
      and(
        eq(workoutExercise.exerciseId, exerciseId),
        isNull(workoutExercise.deletedAt),
        isNull(workout.deletedAt),
        eq(workout.status, 'completed'),
        excludeWorkoutId ? ne(workout.id, excludeWorkoutId) : undefined,
      ),
    )
    .orderBy(desc(workout.startedAt))
    .limit(limit)
    .all();
  if (!rows.length) return [];
  const sets = ctx.db
    .select()
    .from(workoutSet)
    .where(and(inArray(workoutSet.workoutExerciseId, rows.map((r) => r.weId)), isNull(workoutSet.deletedAt)))
    .all();
  return rows.map((r) => sets.filter((s) => s.workoutExerciseId === r.weId).map(toLogged));
}

const toLogged = (s: WorkoutSetRow): LoggedSet => ({
  position: s.position,
  setType: s.setType,
  weightKg: s.weightKg,
  reps: s.reps,
  rpe: s.rpe,
  distanceM: s.distanceM,
  durationS: s.durationS,
  completedAt: s.completedAt,
});

export class ActiveWorkoutExists extends Error {
  constructor(public readonly workoutId: string) {
    super('A workout is already in progress.');
  }
}

export function startWorkout(ctx: Ctx, opts: { title: string; localDate: string; routineId?: string | null }): string {
  const active = getActiveWorkout(ctx);
  if (active) throw new ActiveWorkoutExists(active.id);
  const row = {
    ...stamps(ctx),
    routineId: opts.routineId ?? null,
    title: opts.title,
    localDate: opts.localDate,
    startedAt: nowIso(ctx),
    endedAt: null,
    status: 'active' as const,
    notes: null,
    source: 'app' as const,
    importKey: null,
    hcRecordId: null,
  };
  ctx.db.transaction((tx) => {
    tx.insert(workout).values(row).run();
    if (opts.routineId) {
      const res = tx
        .select()
        .from(routineExercise)
        .where(and(eq(routineExercise.routineId, opts.routineId), isNull(routineExercise.deletedAt)))
        .orderBy(asc(routineExercise.position))
        .all();
      res.forEach((re, i) => {
        const planned = tx
          .select()
          .from(routineSet)
          .where(and(eq(routineSet.routineExerciseId, re.id), isNull(routineSet.deletedAt)))
          .all();
        // Same connection as the transaction (sync driver), so this read is consistent.
        const last = lastTimeSets(exerciseHistory(ctx, re.exerciseId));
        addExerciseTx(ctx, tx, row.id, re.exerciseId, i, planSets(planned, last));
      });
    }
  });
  return row.id;
}

function addExerciseTx(ctx: Ctx, conn: Conn, workoutId: string, exerciseId: string, position: number, sets: LoggedSet[]): string {
  const we = { ...stamps(ctx), workoutId, position, exerciseId, notes: null };
  conn.insert(workoutExercise).values(we).run();
  if (sets.length) {
    conn
      .insert(workoutSet)
      .values(sets.map((s, i) => ({ ...stamps(ctx), workoutExerciseId: we.id, position: i, setType: s.setType, weightKg: s.weightKg, reps: s.reps, rpe: s.rpe ?? null, distanceM: s.distanceM, durationS: s.durationS, completedAt: s.completedAt })))
      .run();
  }
  return we.id;
}

/** Add an exercise to a workout, pre-filled with last time's sets (or one empty set). */
export function addExercise(ctx: Ctx, workoutId: string, exerciseId: string): string {
  const detail = getWorkoutDetail(ctx, workoutId);
  const position = detail ? detail.exercises.length : 0;
  const last = lastTimeSets(exerciseHistory(ctx, exerciseId, workoutId));
  const sets: LoggedSet[] = last.length
    ? last.map((s, i) => ({ ...s, position: i, rpe: null, completedAt: null }))
    : [{ position: 0, setType: 'normal', weightKg: null, reps: null, rpe: null, distanceM: null, durationS: null, completedAt: null }];
  let id = '';
  ctx.db.transaction((tx) => {
    id = addExerciseTx(ctx, tx, workoutId, exerciseId, position, sets);
  });
  return id;
}

export function addSet(ctx: Ctx, workoutExerciseId: string, values?: Partial<SetValues>): string {
  const existing = ctx.db
    .select()
    .from(workoutSet)
    .where(and(eq(workoutSet.workoutExerciseId, workoutExerciseId), isNull(workoutSet.deletedAt)))
    .orderBy(desc(workoutSet.position))
    .all();
  const prev = existing[0];
  const row = {
    ...stamps(ctx),
    workoutExerciseId,
    position: prev ? prev.position + 1 : 0,
    setType: values?.setType ?? 'normal',
    weightKg: values?.weightKg ?? prev?.weightKg ?? null,
    reps: values?.reps ?? prev?.reps ?? null,
    rpe: null,
    distanceM: values?.distanceM ?? prev?.distanceM ?? null,
    durationS: values?.durationS ?? prev?.durationS ?? null,
    completedAt: null,
  };
  ctx.db.insert(workoutSet).values(row).run();
  return row.id;
}

export function updateSet(ctx: Ctx, setId: string, patch: Partial<Pick<WorkoutSetRow, 'setType' | 'weightKg' | 'reps' | 'rpe' | 'distanceM' | 'durationS' | 'completedAt'>>) {
  ctx.db.update(workoutSet).set({ ...patch, updatedAt: nowIso(ctx) }).where(eq(workoutSet.id, setId)).run();
}

export function completeSet(ctx: Ctx, setId: string, values: Partial<SetValues> = {}) {
  updateSet(ctx, setId, { ...values, completedAt: nowIso(ctx) });
}

export function deleteSet(ctx: Ctx, setId: string) {
  const t = nowIso(ctx);
  ctx.db.update(workoutSet).set({ deletedAt: t, updatedAt: t }).where(eq(workoutSet.id, setId)).run();
}

export function removeExercise(ctx: Ctx, workoutExerciseId: string) {
  const t = nowIso(ctx);
  ctx.db.transaction((tx) => {
    tx.update(workoutExercise).set({ deletedAt: t, updatedAt: t }).where(eq(workoutExercise.id, workoutExerciseId)).run();
    tx.update(workoutSet).set({ deletedAt: t, updatedAt: t }).where(eq(workoutSet.workoutExerciseId, workoutExerciseId)).run();
  });
}

export function setExerciseNotes(ctx: Ctx, workoutExerciseId: string, notes: string | null) {
  ctx.db.update(workoutExercise).set({ notes, updatedAt: nowIso(ctx) }).where(eq(workoutExercise.id, workoutExerciseId)).run();
}

/** The most recent completed set in this workout (rest timer counts up from it). */
export function lastCompletedSetAt(ctx: Ctx, workoutId: string): string | null {
  const row = ctx.db
    .select({ at: workoutSet.completedAt })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
    .where(and(eq(workoutExercise.workoutId, workoutId), isNotNull(workoutSet.completedAt), isNull(workoutSet.deletedAt), isNull(workoutExercise.deletedAt)))
    .orderBy(desc(workoutSet.completedAt))
    .get();
  return row?.at ?? null;
}

/** Finish: unfinished (never completed) sets are dropped, the workout is completed. */
export function finishWorkout(ctx: Ctx, workoutId: string, notes?: string | null) {
  const t = nowIso(ctx);
  ctx.db.transaction((tx) => {
    const weIds = tx.select({ id: workoutExercise.id }).from(workoutExercise).where(eq(workoutExercise.workoutId, workoutId)).all().map((r) => r.id);
    if (weIds.length)
      tx.update(workoutSet).set({ deletedAt: t, updatedAt: t }).where(and(inArray(workoutSet.workoutExerciseId, weIds), isNull(workoutSet.completedAt), isNull(workoutSet.deletedAt))).run();
    tx.update(workout).set({ status: 'completed', endedAt: t, updatedAt: t, ...(notes !== undefined ? { notes } : {}) }).where(eq(workout.id, workoutId)).run();
  });
}

export function discardWorkout(ctx: Ctx, workoutId: string) {
  const t = nowIso(ctx);
  ctx.db.update(workout).set({ status: 'discarded', deletedAt: t, updatedAt: t }).where(eq(workout.id, workoutId)).run();
}

export function deleteWorkout(ctx: Ctx, workoutId: string) {
  const t = nowIso(ctx);
  ctx.db.update(workout).set({ deletedAt: t, updatedAt: t }).where(eq(workout.id, workoutId)).run();
}

export function setWorkoutHcRecord(ctx: Ctx, workoutId: string, hcRecordId: string | null) {
  ctx.db.update(workout).set({ hcRecordId, updatedAt: nowIso(ctx) }).where(eq(workout.id, workoutId)).run();
}

export function listWorkouts(ctx: Ctx, opts: { limit?: number; localDate?: string } = {}): WorkoutRow[] {
  return ctx.db
    .select()
    .from(workout)
    .where(and(eq(workout.status, 'completed'), isNull(workout.deletedAt), opts.localDate ? eq(workout.localDate, opts.localDate) : undefined))
    .orderBy(desc(workout.startedAt))
    .limit(opts.limit ?? 200)
    .all();
}

export function importKeys(ctx: Ctx): Set<string> {
  return new Set(
    ctx.db.select({ k: workout.importKey }).from(workout).where(isNotNull(workout.importKey)).all().map((r) => r.k!),
  );
}

// ---------- routines ----------

export type RoutineRow = typeof routine.$inferSelect;

export function listRoutines(ctx: Ctx): (RoutineRow & { exerciseCount: number })[] {
  const rs = ctx.db.select().from(routine).where(isNull(routine.deletedAt)).orderBy(asc(routine.name)).all();
  const res = ctx.db.select({ routineId: routineExercise.routineId }).from(routineExercise).where(isNull(routineExercise.deletedAt)).all();
  return rs.map((r) => ({ ...r, exerciseCount: res.filter((x) => x.routineId === r.id).length }));
}

export interface RoutineDetail {
  routine: RoutineRow;
  exercises: { id: string; exerciseId: string; restSeconds: number | null; sets: (SetValues & { position: number })[] }[];
}

export function getRoutine(ctx: Ctx, id: string): RoutineDetail | null {
  const r = ctx.db.select().from(routine).where(eq(routine.id, id)).get();
  if (!r) return null;
  const res = ctx.db.select().from(routineExercise).where(and(eq(routineExercise.routineId, id), isNull(routineExercise.deletedAt))).orderBy(asc(routineExercise.position)).all();
  const sets = res.length
    ? ctx.db.select().from(routineSet).where(and(inArray(routineSet.routineExerciseId, res.map((x) => x.id)), isNull(routineSet.deletedAt))).orderBy(asc(routineSet.position)).all()
    : [];
  return {
    routine: r,
    exercises: res.map((re) => ({
      id: re.id,
      exerciseId: re.exerciseId,
      restSeconds: re.restSeconds,
      sets: sets.filter((s) => s.routineExerciseId === re.id).map((s) => ({ position: s.position, setType: s.setType, weightKg: s.weightKg, reps: s.reps, distanceM: s.distanceM, durationS: s.durationS })),
    })),
  };
}

/** Replace a routine's contents (the editor saves the whole thing). Creates it when id is null. */
export function saveRoutine(
  ctx: Ctx,
  id: string | null,
  name: string,
  exercises: { exerciseId: string; restSeconds?: number | null; sets: SetValues[] }[],
  source: 'app' | 'hevy' = 'app',
  conn?: Conn,
): string {
  const t = nowIso(ctx);
  const run = (tx: Conn) => {
    let routineId = id;
    if (!routineId) {
      const row = { ...stamps(ctx), name: name.trim(), source };
      tx.insert(routine).values(row).run();
      routineId = row.id;
    } else {
      tx.update(routine).set({ name: name.trim(), updatedAt: t }).where(eq(routine.id, routineId)).run();
      const old = tx.select({ id: routineExercise.id }).from(routineExercise).where(eq(routineExercise.routineId, routineId)).all().map((r) => r.id);
      if (old.length) {
        tx.update(routineSet).set({ deletedAt: t, updatedAt: t }).where(inArray(routineSet.routineExerciseId, old)).run();
        tx.update(routineExercise).set({ deletedAt: t, updatedAt: t }).where(inArray(routineExercise.id, old)).run();
      }
    }
    exercises.forEach((ex, i) => {
      const re = { ...stamps(ctx), routineId: routineId!, position: i, exerciseId: ex.exerciseId, restSeconds: ex.restSeconds ?? null };
      tx.insert(routineExercise).values(re).run();
      if (ex.sets.length)
        tx.insert(routineSet)
          .values(ex.sets.map((s, j) => ({ ...stamps(ctx), routineExerciseId: re.id, position: j, setType: s.setType, weightKg: s.weightKg, reps: s.reps, distanceM: s.distanceM, durationS: s.durationS })))
          .run();
    });
    return routineId!;
  };
  if (conn) return run(conn);
  let out = '';
  ctx.db.transaction((tx) => {
    out = run(tx);
  });
  return out;
}

/** The routine (not deleted, any source) with exactly this name, if there is one. */
export function routineByName(ctx: Ctx, name: string): RoutineRow | undefined {
  return ctx.db.select().from(routine).where(and(eq(routine.name, name.trim()), isNull(routine.deletedAt))).get();
}

/**
 * Save a workout as a routine named after it (spec 0003). replaceId: that routine's contents are replaced;
 * null: a new routine. Returns the routine id.
 */
export function saveWorkoutAsRoutine(ctx: Ctx, workoutId: string, replaceId: string | null): string {
  const detail = getWorkoutDetail(ctx, workoutId);
  if (!detail) throw new Error('Workout not found');
  const exercises = routineFromWorkout(detail.exercises);
  if (!exercises.length) throw new Error('This workout has no completed sets');
  return saveRoutine(ctx, replaceId, detail.workout.title, exercises);
}

export function deleteRoutine(ctx: Ctx, id: string) {
  const t = nowIso(ctx);
  ctx.db.update(routine).set({ deletedAt: t, updatedAt: t }).where(eq(routine.id, id)).run();
}

export function hevyRoutineNames(ctx: Ctx): Set<string> {
  return new Set(ctx.db.select({ n: routine.name }).from(routine).where(and(eq(routine.source, 'hevy'), isNull(routine.deletedAt))).all().map((r) => r.n));
}


// ---------- summaries for lists ----------

export interface WorkoutSummary {
  id: string;
  title: string;
  localDate: string;
  startedAt: string;
  durationS: number | null;
  setsDone: number;
  exercises: number;
  volumeKg: number;
}

export function summarizeWorkouts(ctx: Ctx, rows: WorkoutRow[]): WorkoutSummary[] {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const stats = ctx.db
    .select({
      workoutId: workoutExercise.workoutId,
      weId: workoutExercise.id,
      weightKg: workoutSet.weightKg,
      reps: workoutSet.reps,
      completedAt: workoutSet.completedAt,
    })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
    .where(and(inArray(workoutExercise.workoutId, ids), isNull(workoutSet.deletedAt), isNull(workoutExercise.deletedAt), isNotNull(workoutSet.completedAt)))
    .all();
  return rows.map((w) => {
    const mine = stats.filter((s) => s.workoutId === w.id);
    return {
      id: w.id,
      title: w.title,
      localDate: w.localDate,
      startedAt: w.startedAt,
      durationS: w.endedAt ? Math.round((new Date(w.endedAt).getTime() - new Date(w.startedAt).getTime()) / 1000) : null,
      setsDone: mine.length,
      exercises: new Set(mine.map((s) => s.weId)).size,
      volumeKg: mine.reduce((v, s) => (s.weightKg && s.reps ? v + s.weightKg * s.reps : v), 0),
    };
  });
}

/** Last completed date per routine (routine list). */
export function routineLastDone(ctx: Ctx): Map<string, string> {
  const rows = ctx.db
    .select({ routineId: workout.routineId, title: workout.title, localDate: workout.localDate })
    .from(workout)
    .where(and(eq(workout.status, 'completed'), isNull(workout.deletedAt)))
    .orderBy(desc(workout.localDate))
    .all();
  const out = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const r of rows) {
    if (r.routineId && !out.has(r.routineId)) out.set(r.routineId, r.localDate);
    if (!byName.has(r.title)) byName.set(r.title, r.localDate);
  }
  for (const rt of ctx.db.select({ id: routine.id, name: routine.name }).from(routine).all())
    if (!out.has(rt.id) && byName.has(rt.name)) out.set(rt.id, byName.get(rt.name)!); // Hevy history matches by title
  return out;
}

export function restoreWorkout(ctx: Ctx, workoutId: string) {
  ctx.db.update(workout).set({ deletedAt: null, updatedAt: nowIso(ctx) }).where(eq(workout.id, workoutId)).run();
}

export function updateWorkoutMeta(ctx: Ctx, workoutId: string, patch: { title?: string; notes?: string | null }) {
  ctx.db.update(workout).set({ ...patch, updatedAt: nowIso(ctx) }).where(eq(workout.id, workoutId)).run();
}

export function moveExercise(ctx: Ctx, workoutId: string, workoutExerciseId: string, delta: -1 | 1) {
  const list = ctx.db.select().from(workoutExercise).where(and(eq(workoutExercise.workoutId, workoutId), isNull(workoutExercise.deletedAt))).orderBy(asc(workoutExercise.position)).all();
  const i = list.findIndex((e) => e.id === workoutExerciseId);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return;
  const t = nowIso(ctx);
  ctx.db.transaction((tx) => {
    tx.update(workoutExercise).set({ position: list[j].position, updatedAt: t }).where(eq(workoutExercise.id, list[i].id)).run();
    tx.update(workoutExercise).set({ position: list[i].position, updatedAt: t }).where(eq(workoutExercise.id, list[j].id)).run();
  });
}
