import { getExercises, type ExerciseRow } from '@/data/repos/exercises';
import { exerciseHistory, getWorkoutDetail, lastCompletedSetAt, type WorkoutDetail } from '@/data/repos/workouts';
import { useQuery } from '@/data/store';
import { lastTimeSets, type LoggedSet } from '@/domain/workout';

export interface WorkoutView {
  detail: WorkoutDetail;
  exercises: Map<string, ExerciseRow>;
  /** last time's completed sets per workout_exercise id */
  lastTime: Map<string, LoggedSet[]>;
  restSince: string | null;
}

export function useWorkoutView(id: string): WorkoutView | null {
  return useQuery(
    (ctx) => {
      const detail = getWorkoutDetail(ctx, id);
      if (!detail) return null;
      const exercises = getExercises(ctx, detail.exercises.map((e) => e.exerciseId));
      const lastTime = new Map(detail.exercises.map((we) => [we.id, lastTimeSets(exerciseHistory(ctx, we.exerciseId, id))]));
      return { detail, exercises, lastTime, restSince: lastCompletedSetAt(ctx, id) };
    },
    [id],
  );
}

export const EXERCISE_IMAGE_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
