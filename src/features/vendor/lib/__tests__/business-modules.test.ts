import { betaLabel, betaModules, moduleState } from '../business-modules';

const categories = [
  { module: 'pod', live: true, beta: false, signupsOpen: true },
  { module: 'halls', live: true, beta: true, signupsOpen: true },
  { module: 'gigs', live: false, beta: false, signupsOpen: false },
  { module: 'salon', live: true, beta: false, signupsOpen: false },
] as const;

describe('moduleState', () => {
  it('reads a module as the catalog has it for the person asking', () => {
    expect(moduleState(categories, 'pod')).toEqual({ live: true, beta: false, signupsOpen: true });
    expect(moduleState(categories, 'halls')).toEqual({ live: true, beta: true, signupsOpen: true });
    expect(moduleState(categories, 'salon')).toEqual({ live: true, beta: false, signupsOpen: false });
  });

  it('keeps a switched-off module closed, and one the catalog leaves out', () => {
    expect(moduleState(categories, 'gigs')).toEqual({ live: false, beta: false, signupsOpen: false });
    expect(moduleState(categories, 'clinic')).toEqual({ live: false, beta: false, signupsOpen: false });
    expect(moduleState([{ module: 'turf', live: false, beta: true, signupsOpen: true }], 'turf')).toEqual({ live: false, beta: false, signupsOpen: false });
  });
});

describe('beta modules', () => {
  it('lists only modules open to this person as a tester or staff', () => {
    expect([...betaModules(categories)]).toEqual(['halls']);
    expect(betaModules([]).size).toBe(0);
  });

  it('marks a beta module in text-only labels', () => {
    expect(betaLabel('Function halls & banquets', true)).toBe('Function halls & banquets · Beta');
    expect(betaLabel('Print on demand', false)).toBe('Print on demand');
  });
});
