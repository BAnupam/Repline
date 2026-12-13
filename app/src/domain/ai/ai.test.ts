import { canRetry, classifyHttp, decideAfterError, MAX_ATTEMPTS, manualRetry } from './retry-policy';
import { buildUserPrompt, SYSTEM_INSTRUCTION } from './schema';
import { validateEstimate } from './validate';

const good = {
  items: [{ name: 'Roti (whole wheat)', amount: 2, unit: 'piece', kcal: 240, protein_g: 7, carbs_g: 44, fat_g: 4, assumption: 'Medium roti, no ghee' }],
  confidence: 'medium',
  note: null,
};

describe('validateEstimate (AC7)', () => {
  it('accepts a valid estimate, including JSON text in a code fence', () => {
    expect(validateEstimate(good)).toMatchObject({ ok: true });
    expect(validateEstimate('```json\n' + JSON.stringify(good) + '\n```')).toMatchObject({ ok: true });
  });

  it.each([
    ['not JSON', 'Sorry, I cannot help'],
    ['negative number', { ...good, items: [{ ...good.items[0], kcal: -1 }] }],
    ['missing name', { ...good, items: [{ ...good.items[0], name: ' ' }] }],
    ['too many items', { ...good, items: Array(31).fill(good.items[0]) }],
    ['kcal over 5000', { ...good, items: [{ ...good.items[0], kcal: 9000 }] }],
    ['no items array', { confidence: 'high' }],
  ])('rejects %s with a readable message', (_label, raw) => {
    const r = validateEstimate(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/couldn't be read/);
  });

  it('flags items whose kcal disagree with their macros, without rejecting them', () => {
    const r = validateEstimate({ ...good, items: [{ ...good.items[0], kcal: 900 }] });
    expect(r.ok && r.estimate.items[0].kcalMismatch).toBe(true);
    const fine = validateEstimate(good);
    expect(fine.ok && fine.estimate.items[0].kcalMismatch).toBe(false);
  });

  it('defaults an unknown confidence to low', () => {
    const r = validateEstimate({ ...good, confidence: 'very' });
    expect(r.ok && r.estimate.confidence).toBe('low');
  });
});

describe('retry policy (AC13)', () => {
  const now = new Date('2026-12-13T12:00:00+05:30');

  it('fails a rejected key at once, without automatic retry', () => {
    expect(decideAfterError(0, classifyHttp(401), now)).toMatchObject({ status: 'failed' });
  });

  it('waits on rate limits without using an attempt', () => {
    const d = decideAfterError(1, classifyHttp(429, '120'), now);
    expect(d).toMatchObject({ status: 'queued', attempts: 1 });
    expect(d.status === 'queued' && d.runAfter.getTime() - now.getTime()).toBe(120_000);
  });

  it('backs off transient errors and fails after the last attempt', () => {
    const first = decideAfterError(0, classifyHttp(503), now);
    expect(first.status === 'queued' && (first.runAfter.getTime() - now.getTime()) / 1000).toBe(60);
    expect(decideAfterError(MAX_ATTEMPTS - 1, classifyHttp(503), now)).toMatchObject({ status: 'failed', attempts: MAX_ATTEMPTS });
  });

  it('offers manual retry only within 24 hours of logging', () => {
    expect(canRetry('2026-12-12T13:00:00+05:30', now)).toBe(true);
    expect(canRetry('2026-12-12T11:00:00+05:30', now)).toBe(false);
    expect(manualRetry(now)).toMatchObject({ status: 'queued', attempts: 0 });
  });
});

describe('prompt', () => {
  it('stays tracking-only and sends only the meal', () => {
    expect(SYSTEM_INSTRUCTION).toMatch(/Never give advice/);
    const p = buildUserPrompt({ text: '2 roti, dal, aloo sabzi', imageBase64Jpeg: null, mealType: 'dinner', currentItems: null });
    expect(p).toContain('2 roti, dal, aloo sabzi');
    expect(p).toContain('dinner');
  });
});
