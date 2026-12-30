import { lastDays, nextMoney, shortMoney, ticksFor, yOf } from '../earnings';

describe('sales and earnings', () => {
  it('counts days in India, today included', () => {
    // 12:30 am on 31 December in India.
    expect(lastDays(7, new Date('2026-12-30T19:00:00Z'))).toEqual({ from: '2026-12-25', to: '2026-12-31' });
    expect(lastDays(1, new Date('2026-12-30T18:00:00Z'))).toEqual({ from: '2026-12-30', to: '2026-12-30' });
  });

  it('rounds the axis and always shows zero', () => {
    expect(ticksFor([0, 0])).toEqual([0]);
    expect(ticksFor([90_000, 20_000])).toEqual([0, 50_000, 100_000]);
    expect(ticksFor([-20_000, 40_000])).toEqual([-20_000, 0, 20_000, 40_000]);
    expect(yOf(0, [-100, 0, 100], 80)).toBe(40);
    expect(yOf(0, [0], 80)).toBe(80);
    expect([shortMoney(80_000), shortMoney(1_200_000), shortMoney(15_000_000), shortMoney(-50_000)]).toEqual(['₹800', '₹12K', '₹1.5L', '-₹500']);
  });

  it('skips money held for a problem', () => {
    const held = { availableAt: '2026-12-01T00:00:00Z', held: true };
    const next = { availableAt: '2027-01-02T00:00:00Z', held: false };
    expect(nextMoney([held, next])).toBe(next);
    expect(nextMoney([held])).toBeUndefined();
  });
});
