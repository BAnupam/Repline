/**
 * On-device schema (spec §2). Every user-data table carries id (UUID), created_at, updated_at and
 * deleted_at (tombstone) so change 0002 can sync it. Units: kg, metres, seconds, kcal, grams.
 * Change this file → `npm run db:generate` → commit the generated migration.
 */
import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const syncColumns = {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
};

export const exercise = sqliteTable(
  'exercise',
  {
    ...syncColumns,
    name: text('name').notNull(),
    kind: text('kind', { enum: ['weight_reps', 'bodyweight_reps', 'duration', 'distance_duration'] }).notNull(),
    equipment: text('equipment'),
    primaryMuscle: text('primary_muscle'),
    source: text('source', { enum: ['library', 'custom', 'hevy'] }).notNull(),
    libraryRef: text('library_ref'),
    imagePaths: text('image_paths', { mode: 'json' }).$type<string[]>(),
  },
  (t) => [index('exercise_name_idx').on(t.name), uniqueIndex('exercise_library_ref_uq').on(t.libraryRef)],
);

export const routine = sqliteTable('routine', {
  ...syncColumns,
  name: text('name').notNull(),
  source: text('source', { enum: ['app', 'hevy'] }).notNull(),
});

export const routineExercise = sqliteTable(
  'routine_exercise',
  {
    ...syncColumns,
    routineId: text('routine_id').notNull().references(() => routine.id),
    position: integer('position').notNull(),
    exerciseId: text('exercise_id').notNull().references(() => exercise.id),
    restSeconds: integer('rest_seconds'),
  },
  (t) => [index('routine_exercise_routine_idx').on(t.routineId)],
);

const setValueColumns = {
  setType: text('set_type', { enum: ['normal', 'warmup', 'failure', 'drop'] }).notNull(),
  weightKg: real('weight_kg'),
  reps: integer('reps'),
  distanceM: real('distance_m'),
  durationS: integer('duration_s'),
};

export const routineSet = sqliteTable(
  'routine_set',
  {
    ...syncColumns,
    routineExerciseId: text('routine_exercise_id').notNull().references(() => routineExercise.id),
    position: integer('position').notNull(),
    ...setValueColumns,
  },
  (t) => [index('routine_set_re_idx').on(t.routineExerciseId)],
);

export const workout = sqliteTable(
  'workout',
  {
    ...syncColumns,
    routineId: text('routine_id').references(() => routine.id),
    title: text('title').notNull(),
    localDate: text('local_date').notNull(),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at'),
    status: text('status', { enum: ['active', 'completed', 'discarded'] }).notNull(),
    notes: text('notes'),
    source: text('source', { enum: ['app', 'hevy'] }).notNull(),
    importKey: text('import_key'),
    hcRecordId: text('hc_record_id'),
  },
  (t) => [
    index('workout_date_idx').on(t.localDate),
    uniqueIndex('workout_import_key_uq').on(t.importKey),
    // Only one active workout may exist at a time.
    uniqueIndex('workout_one_active_uq').on(t.status).where(sql`status = 'active' AND deleted_at IS NULL`),
  ],
);

export const workoutExercise = sqliteTable(
  'workout_exercise',
  {
    ...syncColumns,
    workoutId: text('workout_id').notNull().references(() => workout.id),
    position: integer('position').notNull(),
    exerciseId: text('exercise_id').notNull().references(() => exercise.id),
    notes: text('notes'),
  },
  (t) => [index('workout_exercise_workout_idx').on(t.workoutId), index('workout_exercise_exercise_idx').on(t.exerciseId)],
);

export const workoutSet = sqliteTable(
  'workout_set',
  {
    ...syncColumns,
    workoutExerciseId: text('workout_exercise_id').notNull().references(() => workoutExercise.id),
    position: integer('position').notNull(),
    ...setValueColumns,
    rpe: real('rpe'),
    completedAt: text('completed_at'),
  },
  (t) => [index('workout_set_we_idx').on(t.workoutExerciseId)],
);

export const meal = sqliteTable(
  'meal',
  {
    ...syncColumns,
    localDate: text('local_date').notNull(),
    mealType: text('meal_type', { enum: ['breakfast', 'lunch', 'dinner', 'snack'] }).notNull(),
    loggedAt: text('logged_at').notNull(),
    description: text('description'),
    thumbPath: text('thumb_path'),
    status: text('status', { enum: ['pending_estimate', 'estimated', 'manual'] }).notNull(),
    kcal: real('kcal').notNull().default(0),
    proteinG: real('protein_g').notNull().default(0),
    carbsG: real('carbs_g').notNull().default(0),
    fatG: real('fat_g').notNull().default(0),
    aiProvider: text('ai_provider'),
    aiModel: text('ai_model'),
    hcRecordId: text('hc_record_id'),
  },
  (t) => [index('meal_date_idx').on(t.localDate)],
);

export const mealItem = sqliteTable(
  'meal_item',
  {
    ...syncColumns,
    mealId: text('meal_id').notNull().references(() => meal.id),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    amount: real('amount').notNull(),
    unit: text('unit').notNull(),
    kcal: real('kcal').notNull(),
    proteinG: real('protein_g').notNull(),
    carbsG: real('carbs_g').notNull(),
    fatG: real('fat_g').notNull(),
    assumption: text('assumption'),
  },
  (t) => [index('meal_item_meal_idx').on(t.mealId)],
);

export const recovery = sqliteTable('recovery', {
  localDate: text('local_date').primaryKey(),
  id: text('id').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  sleepH: real('sleep_h'),
  waterL: real('water_l'),
  energy: integer('energy'),
  notes: text('notes'),
});

/**
 * AI estimate queue. Holds the request so it can run after reconnecting.
 * The resized photo stays in the app's cache dir (path below), never in the DB.
 */
export const aiJob = sqliteTable(
  'ai_job',
  {
    ...syncColumns,
    mealId: text('meal_id').notNull().references(() => meal.id),
    status: text('status', { enum: ['queued', 'running', 'failed', 'done'] }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    runAfter: text('run_after').notNull(),
    lastError: text('last_error'),
    requestText: text('request_text'),
    requestImagePath: text('request_image_path'),
    /** Pending estimate waiting for the user's review (validated JSON). */
    resultJson: text('result_json'),
  },
  (t) => [index('ai_job_status_idx').on(t.status, t.runAfter), index('ai_job_meal_idx').on(t.mealId)],
);

export const setting = sqliteTable('setting', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull(),
  updatedAt: text('updated_at').notNull(),
});

/** Health Connect writes that failed and must be retried on next launch. */
export const hcOutbox = sqliteTable('hc_outbox', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['workout', 'meal'] }).notNull(),
  entityId: text('entity_id').notNull(),
  op: text('op', { enum: ['upsert', 'delete'] }).notNull(),
  lastError: text('last_error'),
  createdAt: text('created_at').notNull(),
});

export const userTables = { exercise, routine, routineExercise, routineSet, workout, workoutExercise, workoutSet, meal, mealItem, recovery, aiJob } as const;
