/** Display formatting (the only place units are turned into text). */
import type { ExerciseKind, SetValues } from '@/domain/workout';

const trim = (n: number, dp = 1) => String(Math.round(n * 10 ** dp) / 10 ** dp);

export function formatDuration(s: number | null | undefined): string {
  if (!s) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export function formatSet(kind: ExerciseKind, s: Pick<SetValues, 'weightKg' | 'reps' | 'distanceM' | 'durationS'>): string {
  const mmss = (sec: number | null) => (sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}` : '');
  switch (kind) {
    case 'weight_reps':
      return `${s.weightKg ? trim(s.weightKg, 2) : 0} kg × ${s.reps ?? 0}`;
    case 'bodyweight_reps':
      return `${s.reps ?? 0} reps${s.weightKg ? ` (+${trim(s.weightKg, 2)} kg)` : ''}`;
    case 'duration':
      return mmss(s.durationS) || '0:00';
    case 'distance_duration':
      return [s.distanceM ? `${trim(s.distanceM / 1000, 2)} km` : null, mmss(s.durationS) || null].filter(Boolean).join(' · ') || '—';
  }
}

export const formatKg = (kg: number) => (kg >= 1000 ? `${trim(kg / 1000, 1)} t` : `${Math.round(kg)} kg`);

export const SET_TYPE_LABEL = { normal: 'Set', warmup: 'Warm-up', failure: 'Failure', drop: 'Drop' } as const;
export const SET_TYPE_SHORT = { normal: '', warmup: 'W', failure: 'F', drop: 'D' } as const;

export const KIND_LABEL: Record<ExerciseKind, string> = {
  weight_reps: 'Weight × reps',
  bodyweight_reps: 'Reps only',
  duration: 'Duration',
  distance_duration: 'Distance + time',
};
