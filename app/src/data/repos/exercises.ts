import { and, asc, count, eq, inArray, isNull, like } from 'drizzle-orm';

import type { ExerciseKind } from '../../domain/workout';
import { Ctx, stamps } from '../context';
import { exercise } from '../schema';

export type ExerciseRow = typeof exercise.$inferSelect;

export interface LibraryEntry {
  ref: string;
  name: string;
  kind: ExerciseKind;
  equipment: string | null;
  primaryMuscle: string | null;
  images: string[];
}

/** Load the bundled library once (first launch). Returns how many were inserted. */
export function seedLibrary(ctx: Ctx, entries: LibraryEntry[]): number {
  const [{ n }] = ctx.db.select({ n: count() }).from(exercise).where(eq(exercise.source, 'library')).all();
  if (n > 0) return 0;
  ctx.db.transaction((tx) => {
    for (let i = 0; i < entries.length; i += 200) {
      tx.insert(exercise)
        .values(
          entries.slice(i, i + 200).map((e) => ({
            ...stamps(ctx),
            name: e.name,
            kind: e.kind,
            equipment: e.equipment,
            primaryMuscle: e.primaryMuscle,
            source: 'library' as const,
            libraryRef: e.ref,
            imagePaths: e.images,
          })),
        )
        .run();
    }
  });
  return entries.length;
}

/** Search by name. Your own (custom, Hevy) exercises first, then the library. */
export function searchExercises(ctx: Ctx, query: string, limit = 50): ExerciseRow[] {
  const q = `%${query.trim().replace(/[%_]/g, '')}%`;
  const rows = ctx.db
    .select()
    .from(exercise)
    .where(and(isNull(exercise.deletedAt), like(exercise.name, q)))
    .orderBy(asc(exercise.name))
    .limit(limit * 3)
    .all();
  const mine = rows.filter((r) => r.source !== 'library');
  const lib = rows.filter((r) => r.source === 'library');
  return [...mine, ...lib].slice(0, limit);
}

export function getExercise(ctx: Ctx, id: string): ExerciseRow | undefined {
  return ctx.db.select().from(exercise).where(eq(exercise.id, id)).get();
}

export function getExercises(ctx: Ctx, ids: string[]): Map<string, ExerciseRow> {
  if (!ids.length) return new Map();
  return new Map(ctx.db.select().from(exercise).where(inArray(exercise.id, ids)).all().map((e) => [e.id, e]));
}

export function createCustomExercise(ctx: Ctx, name: string, kind: ExerciseKind): ExerciseRow {
  const row = { ...stamps(ctx), name: name.trim(), kind, equipment: null, primaryMuscle: null, source: 'custom' as const, libraryRef: null, imagePaths: null };
  ctx.db.insert(exercise).values(row).run();
  return row;
}

/** Your own exercises by exact name (used by the Hevy import). */
export function ownExercisesByName(ctx: Ctx): Map<string, ExerciseRow> {
  const rows = ctx.db.select().from(exercise).where(and(isNull(exercise.deletedAt), inArray(exercise.source, ['custom', 'hevy']))).all();
  return new Map(rows.map((r) => [r.name, r]));
}
