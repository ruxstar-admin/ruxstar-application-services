import { money } from '@/features/vendor/lib/pod';
import type { ApptBoard, BoardAppointment, BoardStaff, DayTimes, StaffView } from '@/types/appointments';
import { ableStaff, apptPrice, appointmentState, doneByText, durationText, isApptModule, kindFilter, noTimesText, patientText, PLACE_KINDS, placeKinds, priceFromText, timesOf, WORDS } from '../appointments';
import { blockLengths, boardLegend, boardModel, closedText, emptyDayText, freeMinutes, totalsText } from '../board';
import {
  buffersUpTo,
  emptyPatient,
  emptyPlace,
  emptyService,
  emptyStaff,
  LENGTHS,
  patientErrors,
  placeErrors,
  serviceErrors,
  staffErrors,
  toPatient,
  toPlaceInput,
  toServiceInput,
  toStaffInput,
} from '../forms';

const salon = WORDS.salon;
const clinic = WORDS.clinic;
const at = (clock: string) => `2026-11-21T${clock}:00+05:30`;

describe('words and text', () => {
  it('knows the two modules and what each calls things', () => {
    expect(isApptModule('salon')).toBe(true);
    expect(isApptModule('turf')).toBe(false);
    expect([salon.staff, salon.service, clinic.staff, clinic.service, clinic.customer]).toEqual(['stylist', 'service', 'doctor', 'consultation', 'patient']);
  });

  it('says how long and how much', () => {
    expect(durationText(45)).toBe('45 min');
    expect(durationText(60)).toBe('1 hour');
    expect(durationText(90)).toBe('1 hr 30 min');
    expect(durationText(180)).toBe('3 hours');
    expect(priceFromText(30000)).toBe(`From ${money(30000)}`);
    expect(priceFromText(null)).toBe('Not taking bookings');
    expect(patientText({ name: 'Asha', age: 34, gender: 'female' })).toBe('Asha, 34, female');
  });

  it('takes the coupon off the services, never below nothing, with the fee only when something is picked', () => {
    expect(apptPrice({ items: 50000, platformFee: 1000, discount: 10000 })).toEqual({ items: 50000, discount: 10000, fee: 1000, total: 41000 });
    expect(apptPrice({ items: 50000, platformFee: 1000, discount: 90000 }).total).toBe(1000);
    expect(apptPrice({ items: 0, platformFee: 1000 }).total).toBe(0);
  });

  it('says how an appointment stands to each side', () => {
    const cancelled = { status: 'cancelled', arrival: null } as const;
    expect(appointmentState({ ...cancelled, cancelledBy: 'place' }, 'customer', salon)).toBe('The salon cancelled');
    expect(appointmentState({ ...cancelled, cancelledBy: 'customer' }, 'desk', clinic)).toBe('The patient cancelled');
    expect(appointmentState({ status: 'confirmed', cancelledBy: null, arrival: 'arrived' }, 'customer', salon)).toBe('You came');
    expect(appointmentState({ status: 'confirmed', cancelledBy: null, arrival: null }, 'desk', salon)).toBeNull();
  });
});

describe('who and when', () => {
  const person = (id: string, extra: Partial<StaffView> = {}): StaffView => ({ id, name: id.toUpperCase(), title: null, about: null, hours: [], status: 'live', ...extra });
  const staff = [person('a'), person('b'), person('c', { status: 'paused' })];

  it('keeps live staff who can do every service picked', () => {
    expect(ableStaff(staff, [{ staffIds: [] }]).map((p) => p.id)).toEqual(['a', 'b']);
    expect(ableStaff(staff, [{ staffIds: [] }, { staffIds: ['b', 'c'] }]).map((p) => p.id)).toEqual(['b']);
    expect(doneByText({ staffIds: [] }, staff, clinic)).toBe('Every doctor');
    expect(doneByText({ staffIds: ['a', 'b'] }, staff, salon)).toBe('A, B');
  });

  it('shows times only on an open day it can book, and says why not', () => {
    const day: DayTimes = { date: '2026-11-21', minutes: 45, items: 50000, open: true, bookable: true, staff: [], times: [{ startAt: at('10:00'), endAt: at('10:45'), start: '10:00', end: '10:45', free: true, staffIds: ['a'] }] };
    expect(timesOf(day)).toHaveLength(1);
    expect(timesOf({ ...day, open: false })).toEqual([]);
    expect(noTimesText({ ...day, bookable: false }, salon)).toBe('You can’t book this far ahead yet.');
    expect(noTimesText({ ...day, open: false }, clinic)).toBe('No doctor for what you picked works on this day. Try another date.');
    expect(noTimesText({ ...day, times: [] }, salon)).toBe('Every time on this day has gone. Try another date.');
  });
});

describe('boardModel', () => {
  const booking = (extra: Partial<BoardAppointment> = {}): BoardAppointment => ({
    id: 'b1',
    orderNo: 20000001,
    customerName: 'Ravi Kumar',
    customerPhone: '9999999999',
    status: 'confirmed',
    arrival: null,
    services: ['Haircut'],
    startAt: at('10:15'),
    endAt: at('10:45'),
    heldUntil: at('10:45'),
    payBy: null,
    patient: null,
    ...extra,
  });
  const window = { open: '10:00', close: '11:00', startAt: at('10:00'), endAt: at('11:00') };
  const asha: BoardStaff = { id: 's1', name: 'Asha', title: 'Senior stylist', status: 'live', window, bookings: [booking()], blocks: [] };
  const ravi: BoardStaff = { id: 's2', name: 'Ravi', title: null, status: 'paused', window: { ...window, open: '10:30', startAt: at('10:30') }, bookings: [], blocks: [{ startAt: at('10:30'), endAt: at('11:00'), note: 'Lunch break', by: 'Asha' }] };
  const board: ApptBoard = { place: { id: 'p1', name: 'Glow' }, date: '2026-11-21', staff: [asha, ravi], totals: { booked: 1, arrived: 0, noShow: 0, blockedMinutes: 30 } };
  const model = boardModel(board, Date.parse(at('10:10')));

  it('puts every quarter hour anyone works across the top', () => {
    expect(model.columns.map((c) => c.key)).toEqual(['10:00', '10:15', '10:30', '10:45']);
    expect(model.columns[1]!.label).toBe('10:15 am');
    expect(model.rows).toEqual([
      { key: 's1', label: 'Asha', subtitle: '10–11 am' },
      { key: 's2', label: 'Ravi', subtitle: '10:30–11 am · Paused' },
    ]);
  });

  it('labels an appointment or block where it starts and fills the rest', () => {
    expect(model.cells['s1|10:00']).toEqual({ state: 'past' });
    expect(model.cells['s1|10:15']).toEqual({ state: 'booked', label: 'Ravi' });
    expect(model.cells['s1|10:30']).toEqual({ state: 'booked' });
    expect(model.cells['s1|10:45']).toEqual({ state: 'free' });
    expect(model.cells['s2|10:00']).toEqual({ state: 'closed' });
    expect(model.cells['s2|10:30']).toEqual({ state: 'blocked', label: 'Lunch' });
    expect(model.cells['s2|10:45']).toEqual({ state: 'blocked' });
    expect(model.hits['s1|10:30']).toMatchObject({ kind: 'booking', booking: { id: 'b1' } });
    expect(model.hits['s1|10:45']).toMatchObject({ kind: 'free', startAt: new Date(at('10:45')).toISOString(), past: false });
    expect(model.hits['s2|10:15']).toBeUndefined();
  });

  it('marks arrivals, patients and time being paid for', () => {
    const one = (b: BoardAppointment) => boardModel({ ...board, staff: [{ ...asha, bookings: [b] }] }, 0).cells['s1|10:15'];
    expect(one(booking({ arrival: 'arrived' }))).toEqual({ state: 'booked', label: '✓ Ravi' });
    expect(one(booking({ arrival: 'no_show', patient: { name: 'Meena R', age: 8, gender: 'female' } }))).toEqual({ state: 'booked', label: '✗ Meena' });
    expect(one(booking({ status: 'awaiting_payment' }))).toEqual({ state: 'held', label: 'Paying' });
  });

  it('keys only the states on the board, and sums the day', () => {
    expect(boardLegend(model.cells)).toEqual(['free', 'booked', 'blocked', 'past', 'closed']);
    expect(totalsText(board.totals)).toBe('1 booked · 30 min blocked');
    expect(totalsText({ booked: 4, arrived: 2, noShow: 1, blockedMinutes: 0 })).toBe('4 booked · 2 arrived · 1 no-show');
  });

  it('says why a time or a whole day has nothing to book', () => {
    expect(closedText(ravi, '10 am', salon)).toBe('Ravi isn’t working at 10 am. Stylists take bookings only within their own hours and the salon’s.');
    expect(closedText({ ...ravi, window: null }, '10 am', clinic)).toBe('Ravi has the day off, or the clinic is closed. Change their hours to take bookings on this day.');
    expect(emptyDayText(board, salon)).toBeNull();
    const chairs = boardModel({ ...board, staff: [{ ...asha, seats: 3, bookings: asha.bookings.map((b) => ({ ...b, seat: 2 })) }] }, 0);
    expect(chairs.rows.map((r) => r.key)).toEqual(['s1~1', 's1~2', 's1~3']);
    const start = Object.entries(chairs.cells).filter(([, c]) => c.state === 'booked');
    expect(start.length).toBeGreaterThan(0);
    expect(start.every(([key]) => key.startsWith('s1~2|'))).toBe(true);
    const off = { ...board, staff: board.staff.map((p) => ({ ...p, window: null, bookings: [], blocks: [] })) };
    expect(emptyDayText(off, clinic)).toBe('Nobody is working on this day, so there’s nothing to book. Check the clinic’s hours and each doctor’s.');
    expect(boardModel(off, 0).columns).toEqual([]);
  });

  it('blocks free time only up to the next appointment or the end of their hours', () => {
    expect(freeMinutes(asha, at('10:00'))).toBe(15);
    expect(freeMinutes(asha, at('10:45'))).toBe(15);
    expect(freeMinutes({ ...asha, bookings: [] }, at('10:00'))).toBe(60);
    expect(blockLengths(15)).toEqual([15]);
    expect(blockLengths(45)).toEqual([15, 30, 45]);
    expect(blockLengths(180)).toEqual([15, 30, 60, 120, 180]);
    expect(blockLengths(0)).toEqual([]);
  });
});

describe('forms', () => {
  const rules = { refundFullHours: 4, refundHalfHours: 1, minFullHours: 0, maxFullHours: 48 };

  it('checks a place and sends each module only its own fields', () => {
    const draft = { ...emptyPlace(rules), name: 'Glow', address: '12 Lake Road', city: 'Hyderabad', audience: 'women' as const, registration: 'KA-123' };
    expect(placeErrors(draft, rules, 'salon', salon)).toEqual({});
    expect(placeErrors({ ...draft, name: 'G', pincode: '012', fullHours: 60, registration: 'X' }, rules, 'clinic', clinic)).toEqual({
      name: 'Give the clinic a name of 2 to 80 letters.',
      pincode: 'A pincode is 6 digits.',
      refunds: 'The full refund can be from 0 to 48 hours before.',
      registration: 'A registration number is 3 to 60 letters and numbers.',
    });
    expect(placeErrors({ ...draft, hours: draft.hours.map((h) => ({ ...h, open: false })) }, rules, 'salon', salon).hours).toBe('Open it at least one day a week.');
    const asSalon = toPlaceInput(draft, 'salon');
    expect(asSalon.audience).toBe('women');
    expect('registration' in asSalon).toBe(false);
    const asClinic = toPlaceInput(draft, 'clinic');
    expect(asClinic.registration).toBe('KA-123');
    expect('audience' in asClinic).toBe(false);
    expect(asClinic.hours).toHaveLength(7);
  });

  it('starts a new stylist on the place’s hours and checks their days', () => {
    const draft = { ...emptyStaff([{ day: 1, open: '09:00', close: '17:00' }]), name: 'Asha' };
    expect(draft.hours[1]).toEqual({ open: true, from: '09:00', to: '17:00' });
    expect(draft.hours[0]!.open).toBe(false);
    expect(staffErrors(draft, salon)).toEqual({});
    expect(toStaffInput(draft)).toEqual({ name: 'Asha', title: null, about: null, hours: [{ day: 1, open: '09:00', close: '17:00' }], seats: 1, status: 'live' });
    expect(staffErrors({ ...draft, name: '', hours: draft.hours.map((h) => ({ ...h, open: false })) }, clinic)).toEqual({
      name: 'Give the doctor a name of 2 to 60 letters.',
      hours: 'Add at least one working day.',
    });
  });

  it('checks a service and builds what the API takes', () => {
    const draft = { ...emptyService(), name: 'Haircut', category: 'hair', price: '450', minutes: 45, staffIds: ['a'] };
    expect(serviceErrors(draft, salon)).toEqual({});
    expect(toServiceInput(draft)).toEqual({ name: 'Haircut', description: null, category: 'hair', minutes: 45, price: 45000, staffIds: ['a'], status: 'live' });
    expect(serviceErrors({ ...draft, category: '', price: '0' }, clinic)).toEqual({ category: 'Pick what it comes under.', price: 'Enter the price, from ₹1 to ₹1,00,000.' });
    expect(LENGTHS[0]).toEqual({ key: '15', label: '15 min' });
    expect(LENGTHS).toHaveLength(32);
    expect(buffersUpTo(30).map((b) => b.label)).toEqual(['None', '15 min', '30 min']);
  });

  it('needs the patient’s name, age and gender', () => {
    expect(patientErrors(emptyPatient())).toEqual({ name: 'Add the patient’s name.', age: 'Enter an age from 0 to 120.', gender: 'Pick one.' });
    const draft = { ...emptyPatient('Meena'), forSelf: false, age: '8', gender: 'female' as const, reason: '  ' };
    expect(patientErrors(draft)).toEqual({});
    expect(patientErrors({ ...draft, age: '121' }).age).toBe('Enter an age from 0 to 120.');
    expect(toPatient(draft)).toEqual({ name: 'Meena', age: 8, gender: 'female', forSelf: false, reason: null });
  });
});

describe('the buttons on Discover', () => {
  it('shows salons, clinics and hospitals in that order, each with its own name and icon', () => {
    const all = placeKinds('clinic', () => true);
    expect(all).toEqual(['salon', 'clinic', 'hospital']);
    expect(all.map((k) => PLACE_KINDS[k].label)).toEqual(['Salons & spas', 'Clinics', 'Hospitals']);
    expect(new Set(all.map((k) => PLACE_KINDS[k].icon)).size).toBe(3);
  });

  it('leaves out a module that is switched off, but never the one picked', () => {
    expect(placeKinds('salon', (m) => m === 'salon')).toEqual(['salon']);
    expect(placeKinds('hospital', (m) => m === 'clinic')).toEqual(['clinic', 'hospital']);
    expect(placeKinds('hospital', () => false)).toEqual(['hospital']);
  });

  it('asks the API for hospitals or the other clinics, and nothing extra for salons', () => {
    expect(kindFilter('hospital')).toEqual({ kind: 'hospital' });
    expect(kindFilter('clinic')).toEqual({ kind: 'clinic' });
    expect(kindFilter('salon')).toEqual({});
  });
});
