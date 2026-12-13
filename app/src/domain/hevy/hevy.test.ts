import { SAMPLE_HEVY_CSV } from './__fixtures__/sample-hevy';
import { HevyFormatError, parseCsv, parseHevyCsv, parseHevyDate } from './parse';
import { planImport } from './plan-import';

const empty = () => ({ importKeys: new Set<string>(), exerciseNames: new Map(), hevyRoutineNames: new Set<string>() });

describe('CSV reader', () => {
  it('handles quotes, doubled quotes and embedded commas', () => {
    expect(parseCsv('a,"b, c","say ""hi"""\n1,,3')).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['1', '', '3'],
    ]);
  });
});

describe('Hevy dates', () => {
  it('reads "Dec 8, 2026, 4:56 PM" as local time', () => {
    const d = parseHevyDate('Dec 8, 2026, 4:56 PM')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 11, 8, 16, 56]);
  });
  it('handles 12 AM / 12 PM and rejects nonsense', () => {
    expect(parseHevyDate('Dec 1, 2026, 12:30 AM')!.getHours()).toBe(0);
    expect(parseHevyDate('Dec 1, 2026, 12:30 PM')!.getHours()).toBe(12);
    expect(parseHevyDate('Smarch 40, 2026, 9:00 PM')).toBeNull();
    expect(parseHevyDate('Feb 30, 2026, 9:00 PM')).toBeNull();
  });
});

describe('parseHevyCsv (AC1 rules)', () => {
  const result = parseHevyCsv(SAMPLE_HEVY_CSV);

  it('groups rows into workouts by title + start time and reports unreadable ones', () => {
    expect(result.workouts.map((w) => w.title)).toEqual(['MON — Upper A | Chest & Back', 'MON — Upper A | Chest & Back', 'Leg day, "heavy"']);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0].reason).toMatch(/start time/);
  });

  it('keeps exercise order, set types, notes and units', () => {
    const w = result.workouts[0];
    expect(w.exercises.map((e) => e.title)).toEqual(['Incline Bench Press (Dumbbell)', 'Lat Pulldown (Cable)', 'Treadmill']);
    expect(w.exercises[0].sets.map((s) => [s.setType, s.weightKg, s.reps, s.rpe])).toEqual([
      ['warmup', 30, 10, null],
      ['normal', 40, 13, 8.5],
    ]);
    expect(w.exercises[1].sets[0].setType).toBe('failure');
    expect(w.exercises[1].notes).toBe('slow, controlled');
    expect(w.exercises[2].sets[0]).toMatchObject({ distanceM: 2100, durationS: 900, weightKg: null });
  });

  it('dates a workout by its local start, even across midnight', () => {
    expect(result.workouts[2].localDate).toBe('2026-11-30');
    expect(result.workouts[1].notes).toBe('Felt good');
  });

  it('rejects files that are not a Hevy export', () => {
    expect(() => parseHevyCsv('name,date\nx,y')).toThrow(HevyFormatError);
  });
});

describe('planImport', () => {
  const parsed = parseHevyCsv(SAMPLE_HEVY_CSV);

  it('creates exercises with inferred kinds and routines for titles seen twice', () => {
    const plan = planImport(parsed, empty());
    expect(plan.workouts).toHaveLength(3);
    expect(Object.fromEntries(plan.newExercises.map((e) => [e.name, e.kind]))).toEqual({
      'Incline Bench Press (Dumbbell)': 'weight_reps',
      'Lat Pulldown (Cable)': 'weight_reps',
      Treadmill: 'distance_duration',
      'Squat (Barbell)': 'weight_reps',
      Plank: 'duration',
    });
    expect(plan.routines.map((r) => r.name)).toEqual(['MON — Upper A | Chest & Back']);
    expect(plan.routines[0].fromWorkout.startedAt.startsWith('2026-12-08')).toBe(true);
  });

  it('is safe to re-run: imported workouts, exercises and routines are skipped', () => {
    const first = planImport(parsed, empty());
    const again = planImport(parsed, {
      importKeys: new Set(first.workouts.map((w) => w.importKey)),
      exerciseNames: new Map(first.newExercises.map((e) => [e.name, e.kind])),
      hevyRoutineNames: new Set(first.routines.map((r) => r.name)),
    });
    expect([again.workouts.length, again.skipped, again.newExercises.length, again.routines.length]).toEqual([0, 3, 0, 0]);
  });
});
