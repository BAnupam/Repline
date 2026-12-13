import type { ExerciseKind, SetValues } from '@/domain/workout';
import { NumberField, Row } from '@/ui/primitives';

export type Draft = Pick<SetValues, 'weightKg' | 'reps' | 'rpe' | 'distanceM' | 'durationS'>;

/** Inputs for one set; fields follow the exercise kind (spec §3.2). Distance in km and time in min on screen. */
export function SetFields({ kind, value, onChange, showRpe }: { kind: ExerciseKind; value: Draft; onChange: (v: Draft) => void; showRpe?: boolean }) {
  const set = (patch: Partial<Draft>) => onChange({ ...value, ...patch });
  const minutes = value.durationS === null || value.durationS === undefined ? null : Math.round((value.durationS / 60) * 100) / 100;
  return (
    <Row style={{ alignItems: 'flex-end' }}>
      {kind === 'weight_reps' ? <NumberField label="kg" value={value.weightKg} onChange={(v) => set({ weightKg: v })} /> : null}
      {kind === 'weight_reps' || kind === 'bodyweight_reps' ? <NumberField label="Reps" decimals={false} value={value.reps} onChange={(v) => set({ reps: v === null ? null : Math.round(v) })} /> : null}
      {kind === 'distance_duration' ? (
        <NumberField label="km" value={value.distanceM === null ? null : Math.round(value.distanceM) / 1000} onChange={(v) => set({ distanceM: v === null ? null : Math.round(v * 1000) })} />
      ) : null}
      {kind === 'duration' || kind === 'distance_duration' ? <NumberField label="Minutes" value={minutes} onChange={(v) => set({ durationS: v === null ? null : Math.round(v * 60) })} /> : null}
      {showRpe && kind === 'weight_reps' ? <NumberField label="RPE (opt.)" value={value.rpe ?? null} onChange={(v) => set({ rpe: v })} /> : null}
    </Row>
  );
}
