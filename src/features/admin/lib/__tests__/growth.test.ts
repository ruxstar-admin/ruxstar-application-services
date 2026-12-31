import { FIRST_VIEW, growthQuery, pointsOf, sumAt } from '../growth';
import { howMany, peopleFilter, vendorFilter } from '../more-filters';

const NOW = new Date('2026-12-31T06:00:00Z');
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));

describe('growth', () => {
  it('asks for the last 30 days until something else is picked', () => {
    expect(growthQuery(FIRST_VIEW, NOW)).toEqual({ query: { from: '2026-12-02', to: '2026-12-31' } });
    expect(growthQuery({ period: '7', module: 'pod', city: 'pune' }, NOW).query).toEqual({ from: '2026-12-25', to: '2026-12-31', module: 'pod', city: 'pune' });
  });

  it('says what is wrong with chosen dates', () => {
    expect(growthQuery({ period: 'custom', from: '2026-01-01' }).problem).toBe('Choose both dates.');
    expect(growthQuery({ period: 'custom', from: '2026-02-01', to: '2026-01-01' }).problem).toBe('The end date is before the start date.');
    expect(growthQuery({ period: 'custom', from: '2025-01-01', to: '2026-01-02' }).problem).toBe('Choose at most a year.');
    expect(growthQuery({ period: 'custom', from: '2025-01-01', to: '2026-01-01' }).problem).toBeUndefined();
  });

  it('shows weeks for a long range without losing a day', () => {
    expect(pointsOf(days(92))).toHaveLength(92);
    const weeks = pointsOf(days(100));
    expect(weeks).toHaveLength(15);
    expect(weeks[0]!.at).toEqual([0, 1]);
    expect(weeks.at(-1)!.at).toHaveLength(7);
    expect(weeks.reduce((sum, w) => sum + sumAt(days(100).map(() => 1), w.at), 0)).toBe(100);
  });
});

describe('more filters', () => {
  it('keeps what a link asks for and drops what is wrong', () => {
    expect(peopleFilter({ verified: '1', joined: 'today' })).toEqual({ verified: true, joined: 'today' });
    expect(peopleFilter({ from: '2026-01-01', to: '2026-01-31', joined: 'week', city: ' Pune ', role: 'king', interest: 'pod' })).toEqual({ from: '2026-01-01', to: '2026-01-31', city: 'Pune', interest: 'pod' });
    expect(vendorFilter({ segment: 'quiet', city: 'P', from: '2026-02-01', to: '2026-01-01' })).toEqual({ segment: 'quiet' });
  });

  it('counts the dates as one filter', () => {
    expect(howMany({})).toBe(0);
    expect(howMany({ from: '2026-01-01', to: '2026-01-02', city: 'Pune' })).toBe(2);
  });
});
