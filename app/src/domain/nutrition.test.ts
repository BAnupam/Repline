import { kcalFromMacros, remaining, roundMacros, scaleItem, setItemAmount, sumMacros } from './nutrition';

const roti = { name: 'Roti', amount: 2, unit: 'piece', kcal: 240, proteinG: 7, carbsG: 44, fatG: 4 };
const dal = { name: 'Dal', amount: 200, unit: 'g', kcal: 230, proteinG: 13, carbsG: 30, fatG: 6 };

describe('meal totals', () => {
  it('equal the sum of items', () => {
    expect(sumMacros([roti, dal])).toEqual({ kcal: 470, proteinG: 20, carbsG: 74, fatG: 10 });
  });

  it('scale an item with its macros', () => {
    const half = scaleItem(roti, 0.5);
    expect([half.amount, half.kcal, half.proteinG]).toEqual([1, 120, 3.5]);
  });

  it('follow a changed amount proportionally', () => {
    expect(setItemAmount(dal, 300).kcal).toBe(345);
  });

  it('round for storage', () => {
    expect(roundMacros({ kcal: 345.6, proteinG: 19.55, carbsG: 0.04, fatG: 9 })).toEqual({ kcal: 346, proteinG: 19.6, carbsG: 0, fatG: 9 });
  });

  it('compute kcal from macros', () => {
    expect(kcalFromMacros({ proteinG: 10, carbsG: 10, fatG: 10 })).toBe(170);
  });

  it('describe progress against an optional target', () => {
    expect(remaining(null, 500)).toBeNull();
    expect(remaining(2000, 1500)).toEqual({ label: 'remaining', value: 500 });
    expect(remaining(2000, 2100)).toEqual({ label: 'above target', value: 100 });
  });
});
