/**
 * @jest-environment node
 */
import { SAMPLE_HEVY_CSV } from '../domain/hevy/__fixtures__/sample-hevy';
import { createCustomExercise, searchExercises, seedLibrary } from './repos/exercises';
import { buildExport } from './repos/export';
import { enqueueHealth, pendingHealth } from './repos/health-outbox';
import { importHevyCsv } from './repos/hevy-import';
import { attentionMeals, createPendingMeal, dayTotals, deleteMeal, dueJobs, getMeal, mealsForDate, saveMeal, updateJob } from './repos/meals';
import { ensureDeviceId, getSetting, setSetting } from './repos/settings';
import {
  ActiveWorkoutExists, addExercise, deleteRoutine, addSet, completeSet, finishWorkout, getActiveWorkout, getRoutine, getWorkoutDetail, lastCompletedSetAt, listRoutines, listWorkouts, routineByName, saveRoutine, saveWorkoutAsRoutine, startWorkout,
} from './repos/workouts';
import { makeTestCtx } from './test-db';

const SYNC_COLUMNS = ['id', 'created_at', 'updated_at', 'deleted_at'];

describe('schema (AC14)', () => {
  it('gives every user-data table the sync columns', () => {
    const ctx = makeTestCtx();
    const tables = ['exercise', 'routine', 'routine_exercise', 'routine_set', 'workout', 'workout_exercise', 'workout_set', 'meal', 'meal_item', 'recovery', 'ai_job'];
    for (const t of tables) {
      const cols = (ctx.raw.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[]).map((c) => c.name);
      expect({ t, missing: SYNC_COLUMNS.filter((c) => !cols.includes(c)) }).toEqual({ t, missing: [] });
    }
  });

  it('stores one device id per install', () => {
    const ctx = makeTestCtx();
    const id = ensureDeviceId(ctx);
    expect(ensureDeviceId(ctx)).toBe(id);
  });
});

describe('settings', () => {
  it('merges stored values over defaults', () => {
    const ctx = makeTestCtx();
    expect(getSetting(ctx, 'workout').view).toBe('guided');
    setSetting(ctx, 'workout', { view: 'table', restChime: true });
    expect(getSetting(ctx, 'workout')).toEqual({ view: 'table', restChime: true });
  });
});

describe('workouts', () => {
  it('runs a workout from a routine with last time values, and only one at a time (AC2, AC3)', () => {
    const ctx = makeTestCtx();
    const bench = createCustomExercise(ctx, 'Bench', 'weight_reps');
    const routineId = saveRoutine(ctx, null, 'Push', [
      { exerciseId: bench.id, sets: [{ setType: 'normal', weightKg: 40, reps: 8, distanceM: null, durationS: null }, { setType: 'normal', weightKg: 40, reps: 8, distanceM: null, durationS: null }] },
    ]);

    // First session: log one heavier set, leave the second planned set undone.
    const w1 = startWorkout(ctx, { title: 'Push', localDate: '2026-12-13', routineId });
    expect(() => startWorkout(ctx, { title: 'x', localDate: '2026-12-13' })).toThrow(ActiveWorkoutExists);
    const d1 = getWorkoutDetail(ctx, w1)!;
    ctx.advance(60);
    completeSet(ctx, d1.exercises[0].sets[0].id, { weightKg: 45, reps: 10 });
    expect(lastCompletedSetAt(ctx, w1)).not.toBeNull();
    finishWorkout(ctx, w1);
    expect(getWorkoutDetail(ctx, w1)!.exercises[0].sets).toHaveLength(1); // unfinished set dropped
    expect(getActiveWorkout(ctx)).toBeUndefined();

    // Next session: position 0 takes last time (45×10), position 1 the routine (40×8).
    ctx.advance(86400);
    const w2 = startWorkout(ctx, { title: 'Push', localDate: '2026-12-14', routineId });
    const sets = getWorkoutDetail(ctx, w2)!.exercises[0].sets.map((s) => [s.weightKg, s.reps, s.completedAt]);
    expect(sets).toEqual([
      [45, 10, null],
      [40, 8, null],
    ]);
  });

  it('adds an exercise pre-filled from last time and copies the previous set on add', () => {
    const ctx = makeTestCtx();
    const row = createCustomExercise(ctx, 'Row', 'weight_reps');
    const w = startWorkout(ctx, { title: 'Workout', localDate: '2026-12-13' });
    const weId = addExercise(ctx, w, row.id);
    const first = getWorkoutDetail(ctx, w)!.exercises[0].sets[0];
    completeSet(ctx, first.id, { weightKg: 50, reps: 12 });
    addSet(ctx, weId);
    const s = getWorkoutDetail(ctx, w)!.exercises[0].sets;
    expect(s.map((x) => [x.weightKg, x.reps, x.completedAt === null])).toEqual([
      [50, 12, false],
      [50, 12, true],
    ]);
  });
});

describe('Hevy import (AC1 shape)', () => {
  it('imports workouts, exercises and routines, and is safe to run twice', () => {
    const ctx = makeTestCtx();
    const first = importHevyCsv(ctx, SAMPLE_HEVY_CSV);
    expect(first).toMatchObject({ imported: 3, skipped: 0, newExercises: 5, routines: ['MON — Upper A | Chest & Back'] });
    expect(first.failed).toHaveLength(1);
    expect(listWorkouts(ctx)).toHaveLength(3);
    expect(listRoutines(ctx)).toHaveLength(1);

    const second = importHevyCsv(ctx, SAMPLE_HEVY_CSV);
    expect(second).toMatchObject({ imported: 0, skipped: 3, newExercises: 0, routines: [] });
    expect(listWorkouts(ctx)).toHaveLength(3);
  });
});

describe('meals', () => {
  it('queues an estimate, then saves reviewed items with totals = sum of items (AC5)', () => {
    const ctx = makeTestCtx();
    const id = createPendingMeal(ctx, { localDate: '2026-12-13', mealType: 'dinner', description: '2 roti, dal', thumbPath: null, requestImagePath: null, provider: 'gemini', model: 'm' });
    expect(dueJobs(ctx, ctx.now())).toHaveLength(1);
    expect(dayTotals(ctx, '2026-12-13').kcal).toBe(0); // pending meals don't count yet

    const job = getMeal(ctx, id)!.job!;
    updateJob(ctx, job.id, { status: 'done', resultJson: '{}' });
    expect(attentionMeals(ctx, '2026-12-12T00:00:00.000+05:30').map((m) => m.id)).toEqual([id]);

    saveMeal(ctx, {
      id, localDate: '2026-12-13', mealType: 'dinner', description: '2 roti, dal', status: 'estimated',
      items: [
        { name: 'Roti', amount: 2, unit: 'piece', kcal: 240, proteinG: 7, carbsG: 44, fatG: 4 },
        { name: 'Dal', amount: 200, unit: 'g', kcal: 230.4, proteinG: 13, carbsG: 30, fatG: 6 },
      ],
    });
    const m = getMeal(ctx, id)!;
    expect([m.status, m.kcal, m.items.length, m.job]).toEqual(['estimated', 470, 2, null]);
    expect(dayTotals(ctx, '2026-12-13')).toEqual({ kcal: 470, proteinG: 20, carbsG: 74, fatG: 10 });

    deleteMeal(ctx, id);
    expect(mealsForDate(ctx, '2026-12-13')).toHaveLength(0);
  });
});

describe('export (AC10)', () => {
  it('includes the journal and settings, and no key-shaped values', () => {
    const ctx = makeTestCtx();
    seedLibrary(ctx, [{ ref: 'a', name: 'Air Squat', kind: 'bodyweight_reps', equipment: null, primaryMuscle: 'quads', images: [] }]);
    importHevyCsv(ctx, SAMPLE_HEVY_CSV);
    setSetting(ctx, 'ai', { provider: 'gemini', model: null });
    const out = buildExport(ctx, '0.1.0');
    expect(out.tables.workout).toHaveLength(3);
    expect(out.settings.find((s) => s.key === 'ai')).toBeTruthy();
    expect(JSON.stringify(out)).not.toMatch(/apiKey|AIza|sk-/);
    expect(searchExercises(ctx, 'squat').map((e) => e.name)).toEqual(['Squat (Barbell)', 'Air Squat']);
  });
});

describe('Health Connect outbox (AC8 rules)', () => {
  it('queues writes only when Health Connect is on, one entry per record, latest op wins', () => {
    const ctx = makeTestCtx();
    enqueueHealth(ctx, 'meal', 'm1', 'upsert');
    expect(pendingHealth(ctx)).toHaveLength(0);

    setSetting(ctx, 'healthConnect', { enabled: true, lastError: null });
    enqueueHealth(ctx, 'meal', 'm1', 'upsert');
    enqueueHealth(ctx, 'meal', 'm1', 'delete');
    enqueueHealth(ctx, 'workout', 'w1', 'upsert');
    expect(pendingHealth(ctx).map((p) => [p.kind, p.entityId, p.op])).toEqual([
      ['meal', 'm1', 'delete'],
      ['workout', 'w1', 'upsert'],
    ]);
  });
});

describe('save a past workout as a routine (spec 0003)', () => {
  const legDay = (ctx: ReturnType<typeof makeTestCtx>) => listWorkouts(ctx).find((w) => w.title === 'Leg day, "heavy"')!;

  it('turns a one-off imported Hevy workout into a routine (AC15)', () => {
    const ctx = makeTestCtx();
    importHevyCsv(ctx, SAMPLE_HEVY_CSV);
    expect(routineByName(ctx, 'Leg day, "heavy"')).toBeUndefined();

    const w = legDay(ctx);
    const id = saveWorkoutAsRoutine(ctx, w.id, null);
    const r = getRoutine(ctx, id)!;
    const detail = getWorkoutDetail(ctx, w.id)!;
    expect(r.routine).toMatchObject({ name: 'Leg day, "heavy"', source: 'app' });
    expect(r.exercises.map((e) => e.exerciseId)).toEqual(detail.exercises.filter((e) => e.sets.some((s) => s.completedAt)).map((e) => e.exerciseId));
    expect(r.exercises[0].sets[0]).toMatchObject({ setType: 'normal', weightKg: 80, reps: 5 });
    expect(routineByName(ctx, 'Leg day, "heavy"')?.id).toBe(id);
  });

  it('Replace keeps the routine id and swaps its sets; Save as new adds a second routine (AC16)', () => {
    const ctx = makeTestCtx();
    importHevyCsv(ctx, SAMPLE_HEVY_CSV);
    const existing = routineByName(ctx, 'MON — Upper A | Chest & Back')!;
    const older = listWorkouts(ctx).filter((w) => w.title === 'MON — Upper A | Chest & Back').sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0];

    const replaced = saveWorkoutAsRoutine(ctx, older.id, existing.id);
    expect(replaced).toBe(existing.id);
    const r = getRoutine(ctx, existing.id)!;
    expect(r.exercises).toHaveLength(1);
    expect(r.exercises[0].sets).toEqual([expect.objectContaining({ weightKg: 37.5, reps: 12 })]);

    saveWorkoutAsRoutine(ctx, older.id, null);
    expect(listRoutines(ctx).filter((x) => x.name === 'MON — Upper A | Chest & Back')).toHaveLength(2);
  });

  it('ignores deleted routines when looking up a name', () => {
    const ctx = makeTestCtx();
    importHevyCsv(ctx, SAMPLE_HEVY_CSV);
    const id = saveWorkoutAsRoutine(ctx, legDay(ctx).id, null);
    deleteRoutine(ctx, id);
    expect(routineByName(ctx, 'Leg day, "heavy"')).toBeUndefined();
  });
});
