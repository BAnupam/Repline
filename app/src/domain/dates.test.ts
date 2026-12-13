import { addDays, defaultMealType, formatClock, fromLocalDate, isLocalDate, toIsoWithOffset, toLocalDate } from './dates';

describe('local dates (AC9)', () => {
  it('keeps an entry logged at 23:50 on that local date', () => {
    const lateNight = new Date(2026, 11, 13, 23, 50, 0);
    expect(toLocalDate(lateNight)).toBe('2026-12-13');
  });

  it('keeps an entry logged at 00:10 on the new local date', () => {
    expect(toLocalDate(new Date(2026, 11, 14, 0, 10))).toBe('2026-12-14');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('round-trips through fromLocalDate', () => {
    expect(toLocalDate(fromLocalDate('2026-04-02'))).toBe('2026-04-02');
  });

  it('validates date strings', () => {
    expect(isLocalDate('2026-12-13')).toBe(true);
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('13/12/2026')).toBe(false);
  });

  it('writes timestamps with the local offset that parse back to the same instant', () => {
    const d = new Date(2026, 11, 13, 23, 50, 5, 7);
    const iso = toIsoWithOffset(d);
    expect(iso.startsWith('2026-12-13T23:50:05.007')).toBe(true);
    expect(new Date(iso).getTime()).toBe(d.getTime());
  });
});

describe('formatClock', () => {
  it('formats rest time', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(95)).toBe('01:35');
    expect(formatClock(3725)).toBe('1:02:05');
  });
});

describe('defaultMealType', () => {
  it.each([
    [7, 'breakfast'],
    [11, 'lunch'],
    [16, 'snack'],
    [18, 'dinner'],
    [23, 'dinner'],
  ])('%i:00 → %s', (hour, type) => {
    expect(defaultMealType(new Date(2026, 0, 1, hour as number))).toBe(type);
  });
});
