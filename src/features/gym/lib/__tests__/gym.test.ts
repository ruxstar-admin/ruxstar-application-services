import {
  addMonths,
  canCheckInByHand,
  canRenew,
  canStartOn,
  cancelRefundText,
  cancelledText,
  dateText,
  dayRangeText,
  daysBetween,
  daysLeftText,
  distanceText,
  endDateOf,
  freezePreview,
  freezeWindow,
  gymCan,
  gymQuote,
  letsIn,
  openFreeze,
  passRefreshMs,
  passSecondsLeft,
  planName,
  planPriceText,
  priceFromText,
  progressOf,
  renewFrom,
  startWindow,
} from '../gym';

const TODAY = '2026-12-22';
const NOW = Date.parse('2026-12-22T06:30:00Z');
const gym = { id: 'g', name: 'Iron House', address: '', city: 'Hyderabad', point: null, photo: null, suspended: false };
const price = (platformFee: number) => ({ items: 450_000, discount: 0, platformFee, total: 450_000 + platformFee });

describe('days', () => {
  it('counts whole days between two dates, either way', () => {
    expect(daysBetween('2026-12-22', '2027-01-05')).toBe(14);
    expect(daysBetween('2027-01-05', '2026-12-22')).toBe(-14);
    expect(daysBetween(TODAY, TODAY)).toBe(0);
  });

  it('moves by calendar months, holding to the last day of a short month', () => {
    expect(addMonths('2026-12-22', 1)).toBe('2027-01-22');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-15', 14)).toBe('2028-01-15');
  });

  it('ends a month plan the day before the same date, and a trial after its days', () => {
    expect(endDateOf({ kind: 'month_1', days: 0 }, '2026-12-22')).toBe('2027-01-21');
    expect(endDateOf({ kind: 'month_3', days: 0 }, '2026-11-30')).toBe('2027-02-27');
    expect(endDateOf({ kind: 'month_12', days: 0 }, '2027-01-01')).toBe('2027-12-31');
    expect(endDateOf({ kind: 'day_pass', days: 1 }, TODAY)).toBe(TODAY);
    expect(endDateOf({ kind: 'trial', days: 7 }, TODAY)).toBe('2026-12-28');
  });

  it('writes dates and ranges, keeping the year once when it is shared', () => {
    expect(dateText('2027-01-12')).toBe('12 Jan 2027');
    expect(dayRangeText('2027-01-12', '2027-04-11')).toBe('12 Jan – 11 Apr 2027');
    expect(dayRangeText('2026-12-28', '2027-01-27')).toBe('28 Dec 2026 – 27 Jan 2027');
    expect(dayRangeText(TODAY, TODAY)).toBe('22 Dec 2026');
  });
});

describe('plans and prices', () => {
  it('names plans, trials by their days', () => {
    expect(planName({ kind: 'month_3', days: 0 })).toBe('3 months');
    expect(planName({ kind: 'day_pass', days: 1 })).toBe('Day pass');
    expect(planName({ kind: 'trial', days: 7 })).toBe('7-day trial');
  });

  it('prices a plan, with the monthly rate for longer ones', () => {
    expect(planPriceText({ kind: 'month_3', price: 450_000, days: 0, perMonth: 150_000 })).toBe('₹4,500 · ₹1,500 a month');
    expect(planPriceText({ kind: 'month_1', price: 180_000, days: 0, perMonth: 180_000 })).toBe('₹1,800');
    expect(planPriceText({ kind: 'day_pass', price: 20_000, days: 1, perMonth: null })).toBe('₹200 for the day');
    expect(planPriceText({ kind: 'trial', price: 0, days: 3, perMonth: null })).toBe('Free for 3 days');
    expect(planPriceText({ kind: 'trial', price: 9_900, days: 1, perMonth: null })).toBe('₹99 for 1 day');
  });

  it('leads a card with the cheapest month, then a day pass, then a trial', () => {
    expect(priceFromText({ monthlyFrom: 120_000, dayPass: 20_000, trial: null })).toBe('From ₹1,200 a month');
    expect(priceFromText({ monthlyFrom: null, dayPass: 20_000, trial: null })).toBe('Day pass ₹200');
    expect(priceFromText({ monthlyFrom: null, dayPass: null, trial: { days: 3, price: 0 } })).toBe('Free trial');
    expect(priceFromText({ monthlyFrom: null, dayPass: null, trial: null })).toBe('No plans on sale');
  });

  it('shows distance in metres under a kilometre', () => {
    expect(distanceText(0.004)).toBe('10 m away');
    expect(distanceText(0.84)).toBe('840 m away');
    expect(distanceText(2.43)).toBe('2.4 km away');
  });

  it('adds the platform fee only when something is paid, and never discounts below zero', () => {
    expect(gymQuote(450_000, 1_000, 50_000)).toEqual({ items: 450_000, discount: 50_000, platformFee: 1_000, total: 401_000 });
    expect(gymQuote(0, 1_000)).toEqual({ items: 0, discount: 0, platformFee: 0, total: 0 });
    expect(gymQuote(10_000, 1_000, 30_000)).toEqual({ items: 10_000, discount: 10_000, platformFee: 1_000, total: 1_000 });
  });
});

describe('starting and renewing', () => {
  it('starts from today up to the days ahead, plus the day after a renewal', () => {
    const plain = startWindow(TODAY, 30);
    expect(plain).toEqual({ first: TODAY, last: '2027-01-21', extra: null });
    expect(canStartOn('2027-01-21', plain)).toBe(true);
    expect(canStartOn('2027-01-22', plain)).toBe(false);
    expect(canStartOn('2026-12-21', plain)).toBe(false);

    const renewal = startWindow(TODAY, 30, '2027-03-01');
    expect(renewal.extra).toBe('2027-03-01');
    expect(canStartOn('2027-03-01', renewal)).toBe(true);
    expect(canStartOn('2027-02-28', renewal)).toBe(false);
    expect(startWindow(TODAY, 30, '2027-01-10').extra).toBeNull();
  });

  it('renews from the day after the end, or today once ended', () => {
    expect(renewFrom({ endDate: '2027-01-10' }, TODAY)).toBe('2027-01-11');
    expect(renewFrom({ endDate: TODAY }, TODAY)).toBe('2026-12-23');
    expect(renewFrom({ endDate: '2026-12-01' }, TODAY)).toBe(TODAY);
  });

  it('renews paid memberships that are running, frozen or over, at gyms still open', () => {
    expect(canRenew({ status: 'confirmed', state: 'active', gym })).toBe(true);
    expect(canRenew({ status: 'confirmed', state: 'expired', gym })).toBe(true);
    expect(canRenew({ status: 'confirmed', state: 'upcoming', gym })).toBe(false);
    expect(canRenew({ status: 'cancelled', state: 'cancelled', gym })).toBe(false);
    expect(canRenew({ status: 'confirmed', state: 'active', gym: { ...gym, suspended: true } })).toBe(false);
  });
});

describe('freezes', () => {
  const m = { canFreeze: true, startDate: '2026-12-01', endDate: '2027-02-28', freezeDaysLeft: 14 };

  it('opens from the lead days ahead, not before the start, up to the end', () => {
    expect(freezeWindow(m, TODAY, 1)).toEqual({ first: '2026-12-23', last: '2027-02-28', maxDays: 14 });
    expect(freezeWindow({ ...m, startDate: '2027-01-05' }, TODAY, 1)?.first).toBe('2027-01-05');
  });

  it('is closed with no days left, when not allowed, or when the lead runs past the end', () => {
    expect(freezeWindow({ ...m, freezeDaysLeft: 0 }, TODAY, 1)).toBeNull();
    expect(freezeWindow({ ...m, canFreeze: false }, TODAY, 1)).toBeNull();
    expect(freezeWindow({ ...m, endDate: TODAY }, TODAY, 1)).toBeNull();
  });

  it('pushes the end back by the days frozen', () => {
    expect(freezePreview('2027-01-01', 7, '2027-02-28')).toEqual({ to: '2027-01-07', endDate: '2027-03-07' });
  });

  it('finds the freeze running or still to come', () => {
    const past = { from: '2026-12-01', to: '2026-12-05', days: 5, endedEarly: false };
    const next = { from: '2026-12-24', to: '2026-12-30', days: 7, endedEarly: false };
    expect(openFreeze([past, next], TODAY)).toBe(next);
    expect(openFreeze([past], TODAY)).toBeNull();
    expect(openFreeze([{ ...next, days: 0 }], TODAY)).toBeNull();
  });
});

describe('a membership at a glance', () => {
  const base = { startDate: '2026-12-01', endDate: '2026-12-31', freezes: [] };

  it('says how many days are left, when it starts, or how it ended', () => {
    expect(daysLeftText({ ...base, state: 'active' }, TODAY)).toBe('10 days left');
    expect(daysLeftText({ ...base, state: 'active', endDate: TODAY }, TODAY)).toBe('Last day today');
    expect(daysLeftText({ ...base, state: 'upcoming', startDate: '2026-12-23' }, TODAY)).toBe('Starts tomorrow');
    expect(daysLeftText({ ...base, state: 'upcoming', startDate: '2026-12-25' }, TODAY)).toBe('Starts in 3 days');
    expect(daysLeftText({ ...base, state: 'expired', endDate: '2026-12-20' }, TODAY)).toBe('Ended 20 Dec 2026');
    expect(daysLeftText({ ...base, state: 'awaiting_payment' }, TODAY)).toBe('Waiting for payment');
    expect(daysLeftText({ ...base, state: 'cancelled' }, TODAY)).toBe('Cancelled');
    const freezes = [{ from: '2026-12-20', to: '2026-12-26', days: 7, endedEarly: false }];
    expect(daysLeftText({ ...base, state: 'frozen', freezes }, TODAY)).toBe('Frozen until 26 Dec 2026');
  });

  it('tracks how far through it is, within 0 and 1', () => {
    expect(progressOf({ startDate: '2026-12-13', endDate: '2027-01-01' }, TODAY)).toBe(0.5);
    expect(progressOf({ startDate: '2027-01-01', endDate: '2027-01-31' }, TODAY)).toBe(0);
    expect(progressOf({ startDate: '2026-11-01', endDate: '2026-11-30' }, TODAY)).toBe(1);
  });

  it('says who cancelled, as each side sees it', () => {
    expect(cancelledText({ status: 'confirmed', cancelledBy: null }, 'customer')).toBeNull();
    expect(cancelledText({ status: 'cancelled', cancelledBy: 'customer' }, 'customer')).toBe('You cancelled');
    expect(cancelledText({ status: 'cancelled', cancelledBy: 'customer' }, 'desk')).toBe('The member cancelled');
    expect(cancelledText({ status: 'cancelled', cancelledBy: 'gym' }, 'customer')).toBe('The gym cancelled');
    expect(cancelledText({ status: 'cancelled', cancelledBy: 'gym' }, 'desk')).toBe('You cancelled');
    expect(cancelledText({ status: 'cancelled', cancelledBy: null }, 'desk')).toBe('Not paid in time');
  });

  it('previews the refund, keeping the platform fee', () => {
    expect(cancelRefundText({ status: 'awaiting_payment', refundIfCancelled: null, price: price(1_000) })).toBe('Nothing has been paid yet.');
    expect(cancelRefundText({ status: 'confirmed', refundIfCancelled: 450_000, price: price(1_000) })).toBe(
      '₹4,500 comes back to you. The platform fee of ₹10 isn’t refunded.',
    );
    expect(cancelRefundText({ status: 'confirmed', refundIfCancelled: 450_000, price: price(0) })).toBe('₹4,500 comes back to you.');
    expect(cancelRefundText({ status: 'confirmed', refundIfCancelled: 0, price: price(0) })).toBe('Nothing comes back: it was free.');
  });
});

describe('the pass', () => {
  const expiresAt = new Date(NOW + 60_000).toISOString();

  it('refreshes by the hint, and always a few seconds before it runs out', () => {
    expect(passRefreshMs({ expiresAt, refreshIn: 50 }, NOW)).toBe(50_000);
    expect(passRefreshMs({ expiresAt, refreshIn: 59 }, NOW)).toBe(55_000);
    expect(passRefreshMs({ expiresAt: new Date(NOW + 2_000).toISOString(), refreshIn: 50 }, NOW)).toBe(1_000);
  });

  it('counts the seconds left, never below zero', () => {
    expect(passSecondsLeft(expiresAt, NOW)).toBe(60);
    expect(passSecondsLeft(expiresAt, NOW + 59_500)).toBe(1);
    expect(passSecondsLeft(expiresAt, NOW + 90_000)).toBe(0);
  });

  it('lets a member in when checked in now or earlier today', () => {
    expect(letsIn('checked_in')).toBe(true);
    expect(letsIn('already')).toBe(true);
    expect(letsIn('stale')).toBe(false);
    expect(letsIn('frozen')).toBe(false);
  });
});

describe('the desk', () => {
  it('lets the owner do everything and a team member what they were given', () => {
    expect(gymCan({ owner: true, permissions: [] }, 'gym.cancel')).toBe(true);
    expect(gymCan({ owner: false, permissions: ['gym.checkin'] }, 'gym.checkin')).toBe(true);
    expect(gymCan({ owner: false, permissions: ['gym.checkin'] }, 'gym.members')).toBe(false);
    expect(gymCan(null, 'gym.checkin')).toBe(false);
  });

  it('checks in by hand only a running membership not in yet today', () => {
    expect(canCheckInByHand({ state: 'active', checkedInToday: false })).toBe(true);
    expect(canCheckInByHand({ state: 'active', checkedInToday: true })).toBe(false);
    expect(canCheckInByHand({ state: 'frozen', checkedInToday: false })).toBe(false);
    expect(canCheckInByHand({ state: 'upcoming', checkedInToday: false })).toBe(false);
  });
});
