import { refundLine } from '@/lib/booking/refund';
import { money } from '@/features/vendor/lib/pod';
import type { HallBooking } from '@/types/halls';
import {
  balanceText,
  bookingState,
  cancelRefundText,
  hallQuote,
  isWeekendDay,
  packageText,
  paymentSplit,
  platesFor,
  priceFromText,
  priceOn,
  refundAmount,
  refundPercent,
  refundTiers,
  sessionPriceText,
  sessionStartAt,
  sessionText,
} from '../halls';

const DAY = 86_400_000;
const MINUTE = 60_000;
const NOW = Date.parse('2026-12-22T06:30:00Z');
const startIn = (ms: number) => new Date(NOW + ms).toISOString();
const rule = { fullDays: 30, halfDays: 7, halfPercent: 50 };

describe('sessions and prices', () => {
  it('charges the weekend price on Saturdays and Sundays only, and only when there is one', () => {
    expect(isWeekendDay('2026-12-26')).toBe(true);
    expect(isWeekendDay('2026-12-27')).toBe(true);
    expect(isWeekendDay('2026-12-28')).toBe(false);
    const session = { price: 3_000_000, weekendPrice: 4_000_000 };
    expect(priceOn(session, '2026-12-26')).toEqual({ price: 4_000_000, weekend: true });
    expect(priceOn(session, '2026-12-28')).toEqual({ price: 3_000_000, weekend: false });
    expect(priceOn({ price: 3_000_000, weekendPrice: null }, '2026-12-26')).toEqual({ price: 3_000_000, weekend: false });
  });

  it('starts a session at its clock in India, midnight ending the day', () => {
    expect(sessionStartAt('2026-12-26', '18:00')).toBe('2026-12-26T12:30:00.000Z');
    expect(sessionStartAt('2026-12-26', '24:00')).toBe('2026-12-26T18:30:00.000Z');
  });

  it('describes sessions, packages and prices', () => {
    expect(sessionText({ session: 'evening', start: '18:00', end: '23:30' })).toBe('Evening · 6–11:30 pm');
    expect(sessionText({ session: 'full_day', start: '09:00', end: '24:00' })).toBe('Full day · 9 am–midnight');
    expect(sessionPriceText({ price: 3_000_000, weekendPrice: 4_000_000 })).toBe(`${money(3_000_000)}, ${money(4_000_000)} on weekends`);
    expect(sessionPriceText({ price: 3_000_000, weekendPrice: null })).toBe(money(3_000_000));
    expect(packageText({ kind: 'catering', food: 'veg', platePrice: 65_000, minPlates: 200 })).toBe(`Veg · ${money(65_000)} a plate, at least 200 plates`);
    expect(packageText({ kind: 'hall_only', food: null, platePrice: null, minPlates: null })).toBe('The hall alone; bring your own caterer');
    expect(priceFromText(null)).toBe('Not taking bookings');
  });
});

describe('the price of a pick', () => {
  const catering = { kind: 'catering' as const, platePrice: 65_000, minPlates: 200 };

  it('charges the guests or the minimum plates, whichever is more', () => {
    expect(platesFor(catering, 150)).toBe(200);
    expect(platesFor(catering, 250)).toBe(250);
    expect(platesFor({ kind: 'catering', minPlates: null }, 80)).toBe(80);
    expect(platesFor({ kind: 'hall_only', minPlates: null }, 300)).toBe(0);
    expect(platesFor(null, 300)).toBe(0);
  });

  it('adds the session, plates and add-ons, takes off the coupon and adds the platform fee', () => {
    const quote = hallQuote({ hallPrice: 3_000_000, pkg: catering, guests: 250, addOns: [{ price: 500_000 }, { price: 200_000 }], discount: 100_000, platformFee: 500 });
    expect(quote).toEqual({ hall: 3_000_000, catering: 16_250_000, plates: 250, addOns: 700_000, items: 19_950_000, discount: 100_000, platformFee: 500, total: 19_850_500 });
  });

  it('never takes off more than the items cost', () => {
    const quote = hallQuote({ hallPrice: 10_000, discount: 50_000, platformFee: 500 });
    expect(quote).toMatchObject({ items: 10_000, discount: 10_000, total: 500 });
  });
});

describe('advance and balance', () => {
  const terms = { advancePercent: 25, balanceDueDays: 7 };
  const quote = { items: 4_000_000, discount: 0, platformFee: 500 };

  it('takes the platform fee and the advance now, the rest before the due date', () => {
    const startAt = startIn(60 * DAY);
    const split = paymentSplit(quote, terms, startAt, NOW);
    expect(split).toEqual({ now: 1_000_500, later: 3_000_000, dueAt: new Date(Date.parse(startAt) - 7 * DAY).toISOString() });
  });

  it('splits what is left after the coupon', () => {
    expect(paymentSplit({ ...quote, discount: 400_000 }, terms, startIn(60 * DAY), NOW)).toMatchObject({ now: 900_500, later: 2_700_000 });
  });

  it('rounds the advance the way the API does', () => {
    expect(paymentSplit({ items: 333, discount: 0, platformFee: 0 }, terms, startIn(60 * DAY), NOW)).toMatchObject({ now: 83, later: 250 });
  });

  it('takes it all now when the event is sooner than the due date, or the venue wants it all', () => {
    expect(paymentSplit(quote, terms, startIn(7 * DAY), NOW)).toEqual({ now: 4_000_500, later: 0, dueAt: null });
    expect(paymentSplit(quote, terms, startIn(5 * DAY), NOW)).toEqual({ now: 4_000_500, later: 0, dueAt: null });
    expect(paymentSplit(quote, { advancePercent: 100, balanceDueDays: 7 }, startIn(60 * DAY), NOW)).toEqual({ now: 4_000_500, later: 0, dueAt: null });
  });
});

describe('refunds', () => {
  it('gives everything back far enough ahead, the venue’s share in the middle and nothing near the event', () => {
    expect(refundPercent(rule, startIn(30 * DAY), NOW)).toBe(100);
    expect(refundPercent(rule, startIn(30 * DAY - MINUTE), NOW)).toBe(50);
    expect(refundPercent(rule, startIn(7 * DAY), NOW)).toBe(50);
    expect(refundPercent(rule, startIn(7 * DAY - MINUTE), NOW)).toBe(0);
    expect(refundPercent(rule, startIn(-MINUTE), NOW)).toBe(0);
    expect(refundPercent({ fullDays: 14, halfDays: 14, halfPercent: 50 }, startIn(10 * DAY), NOW)).toBe(0);
    expect(refundAmount(1_500_500, 50)).toBe(750_250);
  });

  it('turns the rule into the sentence above Pay', () => {
    expect(refundTiers(rule)).toEqual([
      { hoursBefore: 720, percent: 100 },
      { hoursBefore: 168, percent: 50 },
    ]);
    expect(refundTiers({ fullDays: 30, halfDays: 7, halfPercent: 0 })).toEqual([{ hoursBefore: 720, percent: 100 }]);
    expect(refundLine(refundTiers(rule), 'the event')).toBe('Full refund if you cancel at least 30 days before the event, 50% back if at least 7 days before, and no refund after that.');
  });

  it('says what cancelling gives back', () => {
    const payment = { advance: 1_000_500, balance: 3_000_000, paid: 1_000_500, due: 3_000_000, balanceDueAt: null, overdue: false };
    expect(cancelRefundText({ status: 'awaiting_payment', payment, refundIfCancelled: null })).toBe('Nothing has been paid yet. The date goes back to the venue.');
    expect(cancelRefundText({ status: 'confirmed', payment, refundIfCancelled: { percent: 100, amount: 1_000_500 } })).toBe(`You get back everything you’ve paid: ${money(1_000_500)}.`);
    expect(cancelRefundText({ status: 'confirmed', payment, refundIfCancelled: { percent: 50, amount: 500_250 } })).toBe(
      `You get back 50% of what you’ve paid: ${money(500_250)} of ${money(1_000_500)}.`,
    );
    expect(cancelRefundText({ status: 'confirmed', payment, refundIfCancelled: { percent: 0, amount: 0 } })).toBe(`Cancelling now gives nothing back of the ${money(1_000_500)} you’ve paid.`);
  });
});

describe('how a booking stands', () => {
  const cancelled = (cancelledBy: HallBooking['cancelledBy'], unpaidBalance = false) => ({ status: 'cancelled' as const, cancelledBy, unpaidBalance });

  it('says who cancelled, from each side', () => {
    expect(bookingState(cancelled('customer'), 'customer')).toBe('You cancelled');
    expect(bookingState(cancelled('customer'), 'desk')).toBe('The customer cancelled');
    expect(bookingState(cancelled('venue'), 'customer')).toBe('The venue cancelled');
    expect(bookingState(cancelled('venue'), 'desk')).toBe('You cancelled');
    expect(bookingState(cancelled('venue', true), 'customer')).toBe('Cancelled: the balance wasn’t paid');
    expect(bookingState(cancelled('ruxstar'), 'desk')).toBe('Cancelled by Ruxstar');
    expect(bookingState({ status: 'confirmed', cancelledBy: null, unpaidBalance: false }, 'customer')).toBeNull();
  });

  it('says what is left to pay and by when', () => {
    const base = { advance: 1_000_500, balance: 3_000_000, paid: 1_000_500, due: 3_000_000, balanceDueAt: '2027-02-14T12:30:00.000Z', overdue: false };
    expect(balanceText(base)).toBe(`Balance of ${money(3_000_000)} due by Sun, 14 Feb`);
    expect(balanceText({ ...base, overdue: true })).toBe(`Balance of ${money(3_000_000)} is overdue`);
    expect(balanceText({ ...base, due: 0 })).toBeNull();
  });
});
