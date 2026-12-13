import { carryForward, inferKind, lastTimeSets, LoggedSet, planSets, routineFromWorkout, validateSet, volumeKg } from './workout';

const set = (position: number, weightKg: number | null, reps: number | null, done = true, setType: LoggedSet['setType'] = 'normal'): LoggedSet => ({
  position,
  setType,
  weightKg,
  reps,
  rpe: null,
  distanceM: null,
  durationS: null,
  completedAt: done ? '2026-12-08T17:00:00.000+05:30' : null,
});

describe('inferKind', () => {
  it('classifies Hevy-style rows', () => {
    expect(inferKind([{ weightKg: 40, reps: 10, distanceM: null, durationS: null }])).toBe('weight_reps');
    expect(inferKind([{ weightKg: null, reps: 12, distanceM: null, durationS: null }])).toBe('bodyweight_reps');
    expect(inferKind([{ weightKg: null, reps: null, distanceM: 2100, durationS: 900 }])).toBe('distance_duration');
    expect(inferKind([{ weightKg: null, reps: null, distanceM: null, durationS: 60 }])).toBe('duration');
  });
});

describe('volume', () => {
  it('counts only completed sets', () => {
    expect(volumeKg([set(0, 40, 10), set(1, 50, 8), set(2, 60, 5, false)])).toBe(800);
  });
});

describe('routine start fills last time values (AC2)', () => {
  const routine = [
    { position: 0, setType: 'warmup' as const, weightKg: 20, reps: 10, distanceM: null, durationS: null },
    { position: 1, setType: 'normal' as const, weightKg: 30, reps: 8, distanceM: null, durationS: null },
    { position: 2, setType: 'normal' as const, weightKg: 30, reps: 8, distanceM: null, durationS: null },
  ];

  it('uses the most recent workout that has completed sets', () => {
    const history = [[set(0, 99, 1, false)], [set(0, 30, 10), set(1, 40, 13)], [set(0, 1, 1)]];
    const last = lastTimeSets(history);
    expect(last.map((s) => s.weightKg)).toEqual([30, 40]);

    const planned = planSets(routine, last);
    expect(planned.map((s) => [s.setType, s.weightKg, s.reps])).toEqual([
      ['warmup', 30, 10],
      ['normal', 40, 13],
      ['normal', 30, 8], // no set at position 2 last time → routine value
    ]);
    expect(planned.every((s) => s.completedAt === null)).toBe(true);
  });

  it('falls back to routine values with no history', () => {
    expect(planSets(routine, []).map((s) => s.weightKg)).toEqual([20, 30, 30]);
  });
});

describe('carryForward', () => {
  it('copies values into the next planned set but not a done one', () => {
    const next = carryForward(set(0, 50, 8), set(1, 0, 0, false));
    expect([next.weightKg, next.reps]).toEqual([50, 8]);
    const doneNext = set(1, 10, 1);
    expect(carryForward(set(0, 50, 8), doneNext)).toBe(doneNext);
  });
});

describe('validateSet', () => {
  it('accepts a normal set and rejects bad values', () => {
    expect(validateSet('weight_reps', set(0, 40, 10))).toBeNull();
    expect(validateSet('weight_reps', { ...set(0, 40, 10), rpe: 8.5 })).toBeNull();
    expect(validateSet('weight_reps', { ...set(0, 40, 10), rpe: 8.3 })).toMatch(/RPE/);
    expect(validateSet('weight_reps', set(0, -5, 10))).toMatch(/zero or more/);
    expect(validateSet('weight_reps', set(0, 40, 2.5))).toMatch(/whole number/);
    expect(validateSet('weight_reps', set(0, 40, null))).toMatch(/reps/);
  });
});

describe('routineFromWorkout (spec 0003, AC15)', () => {
  it('keeps exercises in order with their completed sets as planned sets', () => {
    const cardio: LoggedSet = { ...set(0, null, null), distanceM: 2100, durationS: 900 };
    const r = routineFromWorkout([
      { exerciseId: 'bench', sets: [set(0, 30, 10, true, 'warmup'), set(1, 40, 13), set(2, 40, null, false)] },
      { exerciseId: 'skipped', sets: [set(0, 50, 8, false)] },
      { exerciseId: 'empty', sets: [] },
      { exerciseId: 'treadmill', sets: [cardio] },
    ]);
    expect(r).toEqual([
      {
        exerciseId: 'bench',
        sets: [
          { setType: 'warmup', weightKg: 30, reps: 10, distanceM: null, durationS: null },
          { setType: 'normal', weightKg: 40, reps: 13, distanceM: null, durationS: null },
        ],
      },
      { exerciseId: 'treadmill', sets: [{ setType: 'normal', weightKg: null, reps: null, distanceM: 2100, durationS: 900 }] },
    ]);
  });

  it('returns nothing for a workout with no completed sets', () => {
    expect(routineFromWorkout([{ exerciseId: 'bench', sets: [set(0, 40, 8, false)] }])).toEqual([]);
  });
});
