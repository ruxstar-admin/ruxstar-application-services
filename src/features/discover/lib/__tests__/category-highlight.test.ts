import { FADE_MS, LIT_MS, litIndex, nextStep, stepMs } from '../category-highlight';

describe('the category highlight on Discover', () => {
  it('lights one icon at a time, fades it before the next, and starts again after the last', () => {
    const seen: (number | null)[] = [];
    let step = 0;
    for (let i = 0; i < 8; i++) {
      seen.push(litIndex(step, 3, null, false));
      step = nextStep(step, 3);
    }
    expect(seen).toEqual([0, null, 1, null, 2, null, 0, null]);
    expect([stepMs(0), stepMs(1)]).toEqual([LIT_MS, FADE_MS]);
  });

  it('lights the icon being touched or focused instead, also with reduced motion', () => {
    expect(litIndex(0, 3, 2, false)).toBe(2);
    expect(litIndex(1, 3, 0, true)).toBe(0);
  });

  it('lights nothing by itself with reduced motion, and copes with fewer or no categories', () => {
    expect(litIndex(0, 3, null, true)).toBeNull();
    expect(litIndex(4, 2, null, false)).toBeNull();
    expect(nextStep(4, 2)).toBe(1);
    expect(nextStep(3, 0)).toBe(0);
  });
});
