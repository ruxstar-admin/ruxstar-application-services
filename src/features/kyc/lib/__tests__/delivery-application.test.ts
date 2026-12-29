import type { DeliveryCase } from '@/types/kyc';
import { applicationSteps, isPincode } from '../delivery-application';

const base: DeliveryCase = {
  status: 'not_started',
  rejectionReason: null,
  rejectionsLeft: 3,
  submittedAt: null,
  decidedAt: null,
  reference: null,
  waitingFor: null,
  identityVerified: false,
  licence: { number: null, photo: false },
  vehicle: { type: null, number: null, photo: false },
};
const full: DeliveryCase = {
  ...base,
  identityVerified: true,
  licence: { number: 'TS0920190001234', photo: true },
  vehicle: { type: 'bike', number: 'TS09AB1234', photo: true },
};
const states = (c: DeliveryCase) => applicationSteps(c).map((s) => s.state);

describe('delivery application', () => {
  it('starts with identity and moves on as parts are added', () => {
    expect(states(base)).toEqual(['now', 'todo', 'todo', 'todo']);
    expect(states({ ...base, identityVerified: true, licence: { number: 'TS0920190001234', photo: false } })).toEqual(['done', 'now', 'todo', 'todo']);
  });

  it('shows the review once sent', () => {
    expect(states({ ...full, status: 'submitted' })).toEqual(['done', 'done', 'done', 'now']);
    expect(applicationSteps({ ...full, status: 'submitted' })[3]!.note).toBe('Being checked, usually within a day');
    expect(states({ ...full, status: 'approved' })).toEqual(['done', 'done', 'done', 'done']);
    expect(applicationSteps({ ...full, status: 'rejected' })[3]!.note).toBe('Needs a change');
  });

  it('takes a 6-digit pincode', () => {
    expect([isPincode('500081'), isPincode('050008'), isPincode('5000')]).toEqual([true, false, false]);
  });
});
