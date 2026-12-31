import type { Access } from '@/types/admin';
import { allows, within } from '../../access';
import { MODULE_LABEL } from '../../labels';
import { approvalLabel, fieldLabel, fieldValue, isNew, shownChanges } from '../approvals';

jest.mock('@/hooks/use-auth-token', () => ({ useAuthToken: () => '' }));
jest.mock('@/services/admin-service', () => ({ AdminService: {} }));

const names = { modules: MODULE_LABEL, catalog: [{ key: 'support.view' as const, label: 'See help tickets' }] };
const staff = (patch: Partial<Access> = {}): Access => ({ admin: false, title: 'Agent', permissions: ['orders.view'], leads: false, onlyModules: [], onlyCities: [], catalog: [], ...patch });

describe('changes waiting for approval', () => {
  it('reads money, access and limits in plain words', () => {
    expect(fieldLabel('commissionBps')).toBe('Commission');
    expect(fieldValue('commissionBps', 1750, names)).toBe('17.5%');
    expect(fieldValue('platformFee', 0, names)).toBe('₹0');
    expect(fieldValue('riderRate', { base: 3000, includedKm: 3, perKm: 800 }, names)).toBe('₹30 for 3 km, then ₹8 a km');
    expect(fieldValue('permissions', ['support.view'], names)).toBe('See help tickets');
    expect(fieldValue('onlyModules', [], names)).toBe('Every module');
    expect(fieldValue('onlyCities', ['navi mumbai'], names)).toBe('Navi Mumbai');
    expect(fieldValue('managerId', null, names)).toBe('Ruxstar admins');
    expect(fieldValue('released', false, names)).toBe('On hold');
    expect(fieldValue('budget', 500_000, names)).toBe('₹5,000');
    expect(fieldValue('budget', null, names)).toBe('None');
    expect(fieldValue('cities', ['hyderabad', 'navi mumbai'], names)).toBe('Hyderabad, Navi Mumbai');
    expect(fieldValue('endsAt', '2026-12-31T23:59:59+05:30', names)).toContain('2026');
    expect(fieldValue('location', { doorNo: '4', street: null, city: 'Hyderabad', state: 'Telangana', pincode: '500081' }, names)).toBe('4, Hyderabad, Telangana, 500081');
    expect(shownChanges({ kind: 'coupon', changes: [{ field: 'code' }, { field: 'budget' }] })).toEqual([{ field: 'budget' }]);
    expect(isNew({ kind: 'coupon', changes: [{ field: 'code', from: null }, { field: 'endsAt', from: null }] })).toBe(true);
    expect(isNew({ kind: 'coupon', changes: [{ field: 'endsAt', from: null }] })).toBe(false);
    expect(approvalLabel({ kind: 'business', label: 'Asha Prints', module: 'pod' }, MODULE_LABEL)).toBe('Asha Prints: details');
    expect(approvalLabel({ kind: 'module', label: 'pod settings', module: 'pod' }, MODULE_LABEL)).toBe('Print on demand settings');
  });
});

describe('limited staff', () => {
  it('opens staff for heads and admins only', () => {
    expect(allows(staff(), 'leads')).toBe(false);
    expect(allows(staff({ leads: true }), 'leads')).toBe(true);
    expect(allows(staff({ leads: true }), 'admin')).toBe(false);
  });

  it('hides sections outside their modules, and those with no city or module', () => {
    const gyms = staff({ onlyModules: ['gym'] });
    expect(within(gyms, { module: 'gym' })).toBe(true);
    expect(within(gyms, { module: 'clinic' })).toBe(false);
    expect(within(gyms, { closed: 'limited' })).toBe(false);
    expect(within(gyms, { closed: 'city' })).toBe(true);
    expect(within(staff({ onlyCities: ['pune'] }), { closed: 'city' })).toBe(false);
    expect(within(staff(), { module: 'clinic', closed: 'limited' })).toBe(true);
  });
});
