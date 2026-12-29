import type { ModuleSettings, ModuleTester } from '@/types/admin';
import { isGstModule, isModuleName, moduleSummary, testerBlock, testersIntro } from '../modules';

const base: ModuleSettings = {
  module: 'events',
  live: true,
  signupsOpen: true,
  commissionBps: 1250,
  platformFee: 500,
  payouts: null,
  deliveryEnabled: false,
  gstinRequired: false,
  delivery: null,
  eventRules: null,
  coachingRules: null,
  turfRules: null,
  staysRules: null,
  shopRules: null,
  updatedAt: '2026-11-15T00:00:00.000Z',
};

describe('moduleSummary', () => {
  it('shows commission and fee for a business module', () => {
    expect(moduleSummary(base)).toBe('12.5% commission · ₹5 fee');
  });

  it('says when there is no fee and new vendors are closed', () => {
    expect(moduleSummary({ ...base, platformFee: 0, signupsOpen: false })).toBe('12.5% commission · no fee · new vendors closed');
  });

  it('shows withdrawal settings for the ledger', () => {
    expect(moduleSummary({ ...base, module: 'ledger', payouts: { fee: 0, minimum: 10000 } })).toBe('No withdrawal fee · least ₹100');
  });

  it('shows partner pay for delivery', () => {
    const delivery = { riderRate: { base: 4000, includedKm: 3, perKm: 800 }, shopFeeMax: { base: 6000, perKm: 1000 }, offerMinutes: 5, areas: ['hyderabad'] };
    expect(moduleSummary({ ...base, module: 'delivery', delivery })).toBe('Partners get ₹40 a trip · offers wait 5 min');
  });
});

describe('testers', () => {
  const roles = { vendor: false, delivery: false, ruxstarStaff: false, admin: false };
  const testers: ModuleTester[] = [{ user: { id: 'u1', name: 'Asha', username: 'asha', phone: '+919800000001', avatarUrl: null }, addedAt: '2026-12-01T00:00:00.000Z' }];

  it('lets anyone be added who is not already a tester, staff or an admin', () => {
    expect(testerBlock({ id: 'u2', roles }, testers)).toBeNull();
    expect(testerBlock({ id: 'u1', roles }, testers)).toBe('Already a tester');
    expect(testerBlock({ id: 'u3', roles: { ...roles, admin: true } }, testers)).toBe('Admin');
    expect(testerBlock({ id: 'u4', roles: { ...roles, ruxstarStaff: true } }, [])).toBe('Staff');
  });

  it('says the list only matters while the module is off', () => {
    expect(testersIntro('Function halls', false)).toBe(
      'While Function halls is switched off, its testers and Ruxstar staff can still use it, so it can be tried on production before it opens.',
    );
    expect(testersIntro('Function halls', true)).toMatch(/live for everyone now, so this list matters only once it's off\.$/);
  });
});

describe('module keys', () => {
  it('accepts known modules only', () => {
    expect(isModuleName('turf')).toBe(true);
    expect(isModuleName('grocery')).toBe(true);
    expect(isModuleName('toString')).toBe(false);
    expect(isModuleName(undefined)).toBe(false);
    expect(isGstModule('ledger')).toBe(false);
    expect(isGstModule('coaching')).toBe(true);
    expect(isGstModule('grocery')).toBe(true);
  });
});
