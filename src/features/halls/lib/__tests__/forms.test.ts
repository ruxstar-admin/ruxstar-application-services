import type { HallView, PackageView, VendorVenue } from '@/types/halls';
import {
  addOnErrors,
  emptyAddOn,
  emptyHall,
  emptyPackage,
  emptyVenue,
  emptyVisit,
  END_CLOCKS,
  guestsOf,
  guestsProblem,
  hallDraftOf,
  hallErrors,
  packageDraftOf,
  packageErrors,
  START_CLOCKS,
  toAddOnInput,
  toHallInput,
  toPackageInput,
  toVenueInput,
  toVisitInput,
  venueDraftOf,
  venueErrors,
  visitErrors,
  type HallDraft,
} from '../forms';

const RULES = {
  advancePercent: 25,
  minAdvancePercent: 10,
  maxAdvancePercent: 100,
  balanceDueDays: 7,
  minBalanceDueDays: 1,
  maxBalanceDueDays: 30,
  refundFullDays: 30,
  refundHalfDays: 7,
  minFullDays: 7,
  maxFullDays: 90,
};

describe('the venue form', () => {
  it('starts from the module’s defaults and asks for the basics', () => {
    const d = emptyVenue(RULES);
    expect(d).toMatchObject({ advancePercent: 25, balanceDueDays: 7, fullDays: 30, halfDays: 7 });
    expect(Object.keys(venueErrors(d, RULES)).sort()).toEqual(['address', 'city', 'name']);
  });

  it('keeps the payment terms and refunds within the rules', () => {
    const d = { ...emptyVenue(RULES), name: 'Sri Lakshmi Gardens', address: '12 Road No 3, Madhapur', city: 'Hyderabad' };
    expect(venueErrors(d, RULES)).toEqual({});
    expect(venueErrors({ ...d, advancePercent: 5 }, RULES).advance).toBe('The advance can be from 10% to 100%.');
    expect(venueErrors({ ...d, balanceDueDays: 45 }, RULES).balance).toBe('The balance can be due from 1 to 30 days before the event.');
    expect(venueErrors({ ...d, fullDays: 120 }, RULES).refunds).toBe('The full refund can be from 7 to 90 days before.');
    expect(venueErrors({ ...d, halfDays: 40 }, RULES).refunds).toBe('The part refund has to be closer to the event than the full one.');
    expect(venueErrors({ ...d, pincode: '0500' }, RULES).pincode).toBe('A pincode is 6 digits.');
  });

  it('sends what the API takes and reads a saved venue back', () => {
    const d = { ...emptyVenue(RULES), name: ' Gardens ', address: '12 Road No 3', city: 'Hyderabad', pincode: '500081', amenities: ['parking' as const] };
    expect(toVenueInput(d)).toEqual({
      name: 'Gardens',
      description: null,
      venue: { address: '12 Road No 3', city: 'Hyderabad', pincode: '500081' },
      amenities: ['parking'],
      advancePercent: 25,
      balanceDueDays: 7,
      refunds: { fullDays: 30, halfDays: 7 },
      charges: { electricity: null, cleaning: null },
      deposit: null,
    });
    expect(toVenueInput({ ...d, electricity: '1500', deposit: '10000' })).toMatchObject({ charges: { electricity: 150_000, cleaning: null }, deposit: 1_000_000 });
    const saved = {
      name: 'Gardens',
      description: null,
      venue: { address: '12 Road No 3', city: 'Hyderabad', pincode: null, point: null },
      amenities: ['lawn'],
      terms: { advancePercent: 30, balanceDueDays: 10, text: '' },
      refunds: { fullDays: 45, halfDays: 15, halfPercent: 50 },
    } as unknown as VendorVenue;
    expect(venueDraftOf(saved)).toMatchObject({ advancePercent: 30, balanceDueDays: 10, fullDays: 45, halfDays: 15, pincode: '', amenities: ['lawn'] });
  });
});

describe('the hall form', () => {
  const filled = (): HallDraft => {
    const d = emptyHall();
    return { ...d, name: 'Grand Hall', seated: '300', floating: '500', sessions: { ...d.sessions, evening: { ...d.sessions.evening, on: true, price: '40000', weekendPrice: '' } } };
  };

  it('offers quarter hours, ending at midnight at the latest', () => {
    expect(START_CLOCKS).toHaveLength(96);
    expect(START_CLOCKS[0]).toEqual({ key: '00:00', label: '12 am' });
    expect(END_CLOCKS.at(-1)).toEqual({ key: '24:00', label: 'Midnight' });
  });

  it('needs a name, both capacities and at least one session', () => {
    expect(Object.keys(hallErrors(emptyHall())).sort()).toEqual(['floating', 'name', 'seated', 'sessions']);
    expect(hallErrors(filled())).toEqual({});
  });

  it('checks the capacities and each session offered', () => {
    expect(hallErrors({ ...filled(), floating: '200' }).floating).toBe('Floating capacity is at least the seated capacity.');
    const d = filled();
    expect(hallErrors({ ...d, sessions: { ...d.sessions, evening: { ...d.sessions.evening, end: '17:00' } } }).evening).toBe('It has to end after it starts.');
    expect(hallErrors({ ...d, sessions: { ...d.sessions, evening: { ...d.sessions.evening, price: '0' } } }).evening).toBe('Enter the price, from ₹1 to ₹5,00,000.');
    expect(hallErrors({ ...d, sessions: { ...d.sessions, evening: { ...d.sessions.evening, weekendPrice: 'abc' } } }).evening).toBe(
      'Enter the weekend price, from ₹1 to ₹5,00,000, or leave it blank.',
    );
  });

  it('sends only the sessions offered, in paise, with no weekend price when blank', () => {
    expect(toHallInput(filled())).toEqual({
      name: 'Grand Hall',
      description: null,
      seated: 300,
      floating: 500,
      sessions: [{ session: 'evening', start: '18:00', end: '23:30', price: 4_000_000, weekendPrice: null }],
      status: 'live',
    });
  });

  it('reads a saved hall back', () => {
    const hall: HallView = {
      id: 'h1',
      name: 'Grand Hall',
      description: null,
      photos: [],
      seated: 300,
      floating: 500,
      sessions: [{ session: 'full_day', name: 'Full day', start: '09:00', end: '24:00', price: 7_500_000, weekendPrice: 9_000_000 }],
      status: 'paused',
    };
    const d = hallDraftOf(hall);
    expect(d.paused).toBe(true);
    expect(d.sessions.full_day).toEqual({ on: true, start: '09:00', end: '24:00', price: '75000', weekendPrice: '90000' });
    expect(d.sessions.morning.on).toBe(false);
  });
});

describe('packages and add-ons', () => {
  it('needs the food and plate price for catering', () => {
    const d = { ...emptyPackage(), name: 'Gold veg' };
    expect(packageErrors(d)).toEqual({ food: 'Say whether the food is veg, non-veg or both.', platePrice: 'Enter the price per plate, from ₹1 to ₹10,000.' });
    expect(packageErrors({ ...d, food: 'veg', platePrice: '650', minPlates: 'lots' }).minPlates).toBe('Enter the fewest plates charged, or leave it blank.');
    expect(packageErrors({ ...d, kind: 'hall_only' })).toEqual({});
  });

  it('sends catering in paise and clears it for the hall alone', () => {
    const d = { ...emptyPackage(), name: 'Gold veg', food: 'veg' as const, platePrice: '650', minPlates: '200', menu: ' Starters ' };
    expect(toPackageInput(d)).toEqual({ kind: 'catering', name: 'Gold veg', food: 'veg', platePrice: 65_000, minPlates: 200, menu: 'Starters', status: 'live', services: [] });
    expect(toPackageInput({ ...d, kind: 'hall_only' })).toEqual({ kind: 'hall_only', name: 'Gold veg', food: null, platePrice: null, minPlates: null, menu: 'Starters', status: 'live', services: [] });
    const saved: PackageView = { id: 'p1', kind: 'catering', name: 'Gold', food: 'both', platePrice: 80_000, minPlates: null, menu: null, status: 'live', services: [] };
    expect(packageDraftOf(saved)).toMatchObject({ platePrice: '800', minPlates: '', food: 'both' });
  });

  it('prices an add-on within the API’s limits', () => {
    expect(addOnErrors(emptyAddOn())).toEqual({ name: 'Give the add-on a name of 2 to 80 letters.', price: 'Enter the price, from ₹1 to ₹2,00,000.' });
    expect(toAddOnInput({ name: 'Flowers', description: '', price: '5000', paused: true })).toEqual({ name: 'Flowers', description: null, price: 500_000, status: 'paused' });
  });
});

describe('guests', () => {
  it('needs a count for catering, and no more than the hall takes', () => {
    expect(guestsProblem('', true, 500)).toBe('Say how many guests are coming: catering is priced by the plate.');
    expect(guestsProblem('', false, 500)).toBeNull();
    expect(guestsProblem('0', false, 500)).toBe('Enter the number of guests.');
    expect(guestsProblem('600', true, 500)).toBe('This hall takes up to 500 guests. Pick a bigger hall or fewer guests.');
    expect(guestsProblem('450', true, 500)).toBeNull();
    expect(guestsOf('450')).toBe(450);
    expect(guestsOf('')).toBeNull();
  });
});

describe('site visits', () => {
  it('asks for a day from today and a time that ends after it starts', () => {
    const d = emptyVisit('2026-12-23');
    expect(visitErrors(d, '2026-12-22')).toEqual({});
    expect(visitErrors({ ...d, date: '2026-12-21' }, '2026-12-22').date).toBe('Pick a day from today on.');
    expect(visitErrors({ ...d, to: '10:00' }, '2026-12-22').time).toBe('The visit has to end after it starts.');
    expect(visitErrors({ ...d, phone: '12345' }, '2026-12-22').phone).toBe('Enter a 10-digit mobile number, or leave it blank to use yours.');
  });

  it('sends the phone only when given', () => {
    const d = emptyVisit('2026-12-23');
    expect(toVisitInput(d)).toEqual({ date: '2026-12-23', from: '11:00', to: '12:00', message: null });
    expect(toVisitInput({ ...d, phone: '98765 43210', message: ' Wedding, 300 guests ' })).toEqual({
      date: '2026-12-23',
      from: '11:00',
      to: '12:00',
      phone: '9876543210',
      message: 'Wedding, 300 guests',
    });
  });
});
