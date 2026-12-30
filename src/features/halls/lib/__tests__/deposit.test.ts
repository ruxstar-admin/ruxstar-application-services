import { money } from '@/features/vendor/lib/pod';
import type { HallBooking, HallDeposit } from '@/types/halls';
import { balanceText, cancelRefundText, chargesOf, depositText, firstPayment, hallQuote } from '../halls';
import { emptyVenue, venueErrors } from '../forms';

const deposit: HallDeposit = { amount: 1_000_000, state: 'due', paidAt: null, returnAt: null, claim: null, kept: 0, note: null };
const payment = { advance: 1_000_500, balance: 3_000_000, paid: 1_000_500, due: 4_000_000, balanceDueAt: '2027-02-14T12:30:00.000Z', overdue: false };

describe('charges the venue adds', () => {
  it('are part of the price, and nothing changes for a venue without them', () => {
    expect(chargesOf({ electricity: 150_000, cleaning: null })).toEqual([{ kind: 'electricity', price: 150_000 }]);
    expect(chargesOf(undefined)).toEqual([]);
    expect(hallQuote({ hallPrice: 3_000_000, charges: { electricity: 150_000, cleaning: 50_000 }, platformFee: 500 })).toMatchObject({ items: 3_200_000, total: 3_200_500 });
    expect(hallQuote({ hallPrice: 3_000_000, platformFee: 500 }).total).toBe(3_000_500);
  });
});

describe('the refundable deposit', () => {
  it('goes with the last payment', () => {
    expect(firstPayment({ payment, deposit })).toBe(1_000_500);
    expect(firstPayment({ payment: { ...payment, advance: 4_000_500, balance: 0 }, deposit })).toBe(5_000_500);
    expect(firstPayment({ payment, deposit: undefined })).toBe(1_000_500);
    expect(balanceText(payment, deposit)).toBe(`Balance and deposit of ${money(4_000_000)} due by Sun, 14 Feb`);
  });

  it('comes back in full when the booking is cancelled', () => {
    const b = { status: 'confirmed' as const, payment, refundIfCancelled: { percent: 0, amount: 0 } } satisfies Partial<HallBooking>;
    expect(cancelRefundText({ ...b, deposit: { ...deposit, state: 'held' } })).toContain(`The ${money(1_000_000)} deposit comes back in full.`);
    expect(cancelRefundText({ ...b, deposit })).not.toContain('deposit');
  });

  it('says what was asked for and what Ruxstar decided, from each side', () => {
    const claim = { amount: 400_000, reason: 'Two lights broken', at: '2027-02-22T10:00:00.000Z' };
    expect(depositText({ ...deposit, state: 'claimed', claim }, 'customer')).toBe(`The venue asked to keep ${money(400_000)} for damage: “Two lights broken”. Ruxstar is checking and will decide.`);
    expect(depositText({ ...deposit, state: 'returned', claim, kept: 300_000, note: 'One light' }, 'desk')).toBe(`You kept ${money(300_000)} for damage and ${money(700_000)} went back to the customer. Ruxstar’s note: “One light”`);
    expect(depositText({ ...deposit, state: 'returned' }, 'customer')).toBe(`${money(1_000_000)} went back to how you paid.`);
  });

  it('is limited like the API limits it', () => {
    const rules = { advancePercent: 25, balanceDueDays: 7, refundFullDays: 30, refundHalfDays: 7 };
    const limits = { minAdvancePercent: 10, maxAdvancePercent: 100, minBalanceDueDays: 1, maxBalanceDueDays: 60, minFullDays: 1, maxFullDays: 90 };
    const d = emptyVenue(rules);
    expect(venueErrors({ ...d, deposit: '200000' }, limits).deposit).toBeUndefined();
    expect(venueErrors({ ...d, deposit: '200001' }, limits).deposit).toBeTruthy();
    expect(venueErrors({ ...d, cleaning: 'abc' }, limits).cleaning).toBeTruthy();
    expect(venueErrors(d, limits)).not.toHaveProperty('electricity');
  });
});
