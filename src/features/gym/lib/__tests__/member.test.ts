import { money } from '@/features/vendor/lib/pod';
import { offlineText } from '../gym';
import { emptyMember, memberErrors, toMemberInput } from '../member';

describe('a member who paid at the gym', () => {
  const draft = { ...emptyMember('2026-12-30'), name: ' Asha ', phone: '9000000001' };

  it('sends what the API takes', () => {
    expect(memberErrors(draft)).toEqual({});
    expect(toMemberInput({ ...draft, paid: '1500' })).toEqual({ name: 'Asha', phone: '9000000001', plan: 'month_1', startDate: '2026-12-30', paid: 150_000, method: 'cash' });
    expect(toMemberInput(draft).paid).toBeNull();
  });

  it('asks for a name, a mobile number and a real amount', () => {
    expect(Object.keys(memberErrors({ ...draft, name: 'A', phone: '12345', paid: '500001' })).sort()).toEqual(['name', 'paid', 'phone']);
  });

  it('says how they paid', () => {
    expect(offlineText({ paid: 150_000, method: 'upi' })).toBe(`Paid ${money(150_000)} by UPI at the gym`);
    expect(offlineText({ paid: null, method: null })).toBe('Paid at the gym');
  });
});
