/** Apply a Hevy import plan in one transaction (spec §3.4). Imported workouts are not sent to Health Connect. */
import { parseHevyCsv } from '../../domain/hevy/parse';
import { planImport } from '../../domain/hevy/plan-import';
import { Ctx, stamps } from '../context';
import { exercise, workout, workoutExercise, workoutSet } from '../schema';
import { ownExercisesByName } from './exercises';
import { hevyRoutineNames, importKeys, saveRoutine } from './workouts';

export interface ImportReport {
  imported: number;
  skipped: number;
  failed: { title: string; startTime: string; reason: string }[];
  newExercises: number;
  routines: string[];
}

export function importHevyCsv(ctx: Ctx, csvText: string): ImportReport {
  const parsed = parseHevyCsv(csvText);
  const own = ownExercisesByName(ctx);
  const plan = planImport(parsed, {
    importKeys: importKeys(ctx),
    exerciseNames: new Map([...own].map(([n, e]) => [n, e.kind])),
    hevyRoutineNames: hevyRoutineNames(ctx),
  });

  ctx.db.transaction((tx) => {
    const idByName = new Map([...own].map(([n, e]) => [n, e.id]));
    for (const ex of plan.newExercises) {
      const row = { ...stamps(ctx), name: ex.name, kind: ex.kind, equipment: null, primaryMuscle: null, source: 'hevy' as const, libraryRef: null, imagePaths: null };
      tx.insert(exercise).values(row).run();
      idByName.set(ex.name, row.id);
    }

    for (const w of plan.workouts) {
      const wRow = {
        ...stamps(ctx),
        routineId: null,
        title: w.title,
        localDate: w.localDate,
        startedAt: w.startedAt,
        endedAt: w.endedAt,
        status: 'completed' as const,
        notes: w.notes,
        source: 'hevy' as const,
        importKey: w.importKey,
        hcRecordId: null,
      };
      tx.insert(workout).values(wRow).run();
      w.exercises.forEach((ex, i) => {
        const we = { ...stamps(ctx), workoutId: wRow.id, position: i, exerciseId: idByName.get(ex.title)!, notes: ex.notes };
        tx.insert(workoutExercise).values(we).run();
        if (ex.sets.length)
          tx.insert(workoutSet)
            .values(
              ex.sets.map((s, j) => ({
                ...stamps(ctx),
                workoutExerciseId: we.id,
                position: j,
                setType: s.setType,
                weightKg: s.weightKg,
                reps: s.reps,
                rpe: s.rpe ?? null,
                distanceM: s.distanceM,
                durationS: s.durationS,
                completedAt: w.startedAt, // spec §3.4: imported sets are done at start_time
              })),
            )
            .run();
      });
    }

    for (const r of plan.routines) {
      saveRoutine(
        ctx,
        null,
        r.name,
        r.fromWorkout.exercises.map((ex) => ({
          exerciseId: idByName.get(ex.title)!,
          sets: ex.sets.map((s) => ({ setType: s.setType, weightKg: s.weightKg, reps: s.reps, distanceM: s.distanceM, durationS: s.durationS })),
        })),
        'hevy',
        tx,
      );
    }
  });

  return { imported: plan.workouts.length, skipped: plan.skipped, failed: plan.failed, newExercises: plan.newExercises.length, routines: plan.routines.map((r) => r.name) };
}
