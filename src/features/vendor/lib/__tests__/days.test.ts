import { daysLabel, reversed } from '../days';

describe('days', () => {
  it('says which days are picked', () => {
    expect(daysLabel({})).toBe('Any date');
    expect(daysLabel({ from: '2026-12-10', to: '2026-12-10' })).toBe('10 Dec');
    expect(daysLabel({ from: '2026-12-10', to: '2026-12-12' })).toBe('10 Dec to 12 Dec');
    expect(daysLabel({ from: '2026-12-10' })).toBe('From 10 Dec');
    expect(daysLabel({ to: '2026-12-12' })).toBe('Up to 12 Dec');
  });

  it('spots an end before the start, but allows one day', () => {
    expect(reversed({ from: '2026-12-12', to: '2026-12-10' })).toBe(true);
    expect(reversed({ from: '2026-12-10', to: '2026-12-10' })).toBe(false);
    expect(reversed({ from: '2026-12-10' })).toBe(false);
  });
});
