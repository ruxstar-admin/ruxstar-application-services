import { nextSteps } from '@/features/pod/lib/order';

describe('design check', () => {
  it('stops the shop from printing until the customer approves the design', () => {
    for (const state of ['wanted', 'sent', 'changes'] as const) expect(nextSteps({ status: 'accepted', designCheck: { state } })).toEqual([]);
    expect(nextSteps({ status: 'accepted', designCheck: { state: 'approved' } })).toEqual(['printing', 'ready']);
    expect(nextSteps({ status: 'accepted' })).toEqual(['printing', 'ready']);
    expect(nextSteps({ status: 'placed', designCheck: { state: 'wanted' } })).toEqual(['accepted', 'rejected']);
  });
});
