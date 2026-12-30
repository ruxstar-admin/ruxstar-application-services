import { earnedOf, lookOf } from '@/features/vendor/lib/statement';
import { nextSteps } from '@/features/pod/lib/order';

describe('design check', () => {
  it('stops the shop from printing until the customer approves the design', () => {
    for (const state of ['wanted', 'sent', 'changes'] as const) expect(nextSteps({ status: 'accepted', designCheck: { state } })).toEqual([]);
    expect(nextSteps({ status: 'accepted', designCheck: { state: 'approved' } })).toEqual(['printing', 'ready']);
    expect(nextSteps({ status: 'accepted' })).toEqual(['printing', 'ready']);
    expect(nextSteps({ status: 'placed', designCheck: { state: 'wanted' } })).toEqual(['accepted', 'rejected']);
  });
});

describe('money Ruxstar keeps', () => {
  const refund = (id: string) => ({ id, reason: null, by: 'system' as const });
  it('is never called a refund in the shop\'s payments', () => {
    const kept = { kind: 'refund' as const, refund: refund('forfeit:1') };
    expect(lookOf(kept).title).toBe('Kept by Ruxstar');
    expect(earnedOf({ state: 'refunded', lines: [kept] }).label).toBe('Cancelled, no payout');
    expect(lookOf({ kind: 'refund', refund: refund('rf_1') }).title).toBe('Refund to customer');
    expect(earnedOf({ state: 'refunded', lines: [{ refund: refund('rf_1') }] }).label).toBe('Refunded');
  });
});
