import type { CalendarDay, HalfView } from '@/types/halls';
import {
  blockable,
  bookingsOn,
  busyDays,
  dayLook,
  dayNumber,
  daysOfMonth,
  firstFreeDay,
  freeSessions,
  halfLook,
  halfText,
  monthLabel,
  monthRange,
  monthWeeks,
  shiftMonth,
  thisMonth,
  totalsText,
  unblockable,
} from '../calendar';

const NOW = Date.parse('2026-12-22T06:30:00Z');

const session = (name: 'morning' | 'evening' | 'full_day', free: boolean) => ({ session: name, start: '09:00', end: '15:00', price: 3_000_000, weekend: false, free });
const day = (date: string, bookable: boolean, frees: [boolean, boolean, boolean]): CalendarDay => ({
  date,
  bookable,
  sessions: [session('morning', frees[0]), session('evening', frees[1]), session('full_day', frees[2])],
});

const free: HalfView = { state: 'free', session: null, booking: null, note: null, by: null };
const blocked = (note: string | null = null): HalfView => ({ state: 'blocked', session: 'morning', booking: null, note, by: 'Ravi' });
const booked = (id: string, session: 'morning' | 'evening' | 'full_day', overdue = false): HalfView => ({
  state: 'booked',
  session,
  booking: { id, orderNo: 12, customerName: 'Asha', guests: 200, status: 'confirmed', due: overdue ? 3_000_000 : 0, overdue },
  note: null,
  by: null,
});

describe('months', () => {
  it('pages across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 13)).toBe('2028-01');
    expect(monthLabel('2027-01')).toBe('January 2027');
  });

  it('knows how long each month is', () => {
    expect(daysOfMonth('2026-12')).toHaveLength(31);
    expect(daysOfMonth('2027-02')).toHaveLength(28);
    expect(daysOfMonth('2028-02')).toHaveLength(29);
    expect(daysOfMonth('2027-02')[0]).toBe('2027-02-01');
  });

  it('lays a month out in weeks from Monday', () => {
    const weeks = monthWeeks('2026-12');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
    expect(monthWeeks('2027-02')[0]![0]).toBe('2027-02-01');
    expect(dayNumber('2026-12-05')).toBe('5');
  });

  it('pages from this month in India to the last one bookings reach', () => {
    expect(thisMonth(Date.parse('2026-12-31T19:00:00Z'))).toBe('2027-01');
    expect(monthRange(365, NOW)).toEqual({ first: '2026-12', last: '2027-12' });
    expect(monthRange(30, NOW)).toEqual({ first: '2026-12', last: '2027-01' });
  });
});

describe('the customer’s calendar', () => {
  it('marks days closed, full, partly free or free', () => {
    expect(dayLook(undefined)).toBe('closed');
    expect(dayLook(day('2026-12-21', false, [true, true, true]))).toBe('closed');
    expect(dayLook(day('2026-12-26', true, [false, false, false]))).toBe('full');
    expect(dayLook(day('2026-12-26', true, [true, false, false]))).toBe('some');
    expect(dayLook(day('2026-12-26', true, [true, true, true]))).toBe('free');
    expect(dayLook({ date: '2026-12-26', bookable: true, sessions: [] })).toBe('closed');
  });

  it('offers only the free sessions of a bookable day', () => {
    expect(freeSessions(day('2026-12-26', true, [false, true, false])).map((s) => s.session)).toEqual(['evening']);
    expect(freeSessions(day('2026-12-21', false, [true, true, true]))).toEqual([]);
    expect(firstFreeDay([day('2026-12-21', false, [true, true, true]), day('2026-12-22', true, [false, false, false]), day('2026-12-23', true, [true, false, false])])).toBe(
      '2026-12-23',
    );
    expect(firstFreeDay([])).toBeNull();
  });
});

describe('the desk calendar', () => {
  const hall = {
    sessions: [
      { session: 'morning' as const, name: 'Morning', start: '09:00', end: '15:00', price: 1, weekendPrice: null },
      { session: 'evening' as const, name: 'Evening', start: '18:00', end: '23:30', price: 1, weekendPrice: null },
      { session: 'full_day' as const, name: 'Full day', start: '09:00', end: '23:30', price: 1, weekendPrice: null },
    ],
  };

  it('blocks a session only when every half it takes is free', () => {
    expect(blockable(hall, { date: '2026-12-26', am: free, pm: free })).toEqual(['morning', 'evening', 'full_day']);
    expect(blockable(hall, { date: '2026-12-26', am: booked('b1', 'morning'), pm: free })).toEqual(['evening']);
    expect(blockable({ sessions: hall.sessions.slice(0, 1) }, { date: '2026-12-26', am: free, pm: free })).toEqual(['morning']);
  });

  it('unblocks the halves that are blocked', () => {
    expect(unblockable({ date: '2026-12-26', am: blocked(), pm: blocked() })).toEqual(['full_day', 'morning', 'evening']);
    expect(unblockable({ date: '2026-12-26', am: free, pm: blocked() })).toEqual(['evening']);
    expect(unblockable({ date: '2026-12-26', am: free, pm: free })).toEqual([]);
  });

  it('counts a full-day booking once', () => {
    expect(bookingsOn({ date: '2026-12-26', am: booked('b1', 'full_day'), pm: booked('b1', 'full_day') })).toHaveLength(1);
    expect(bookingsOn({ date: '2026-12-26', am: booked('b1', 'morning'), pm: booked('b2', 'evening') }).map((b) => b.id)).toEqual(['b1', 'b2']);
  });

  it('describes each half and lists the busy days', () => {
    expect(halfText(free)).toBe('Free');
    expect(halfText({ ...free, state: 'held' })).toBe('Someone is paying');
    expect(halfText(blocked('Maintenance'))).toBe('Blocked: Maintenance');
    expect(halfText(booked('b1', 'evening'))).toBe('#12 Asha · Evening');
    expect(halfText(booked('b1', 'full_day', true))).toBe('#12 Asha · Full day · balance overdue');
    expect(busyDays({ days: [{ date: '2026-12-26', am: free, pm: free }, { date: '2026-12-27', am: free, pm: blocked() }] }).map((d) => d.date)).toEqual(['2026-12-27']);
  });

  it('draws free halves of past days as gone, and the rest as they stand', () => {
    expect(halfLook(free, false)).toBe('free');
    expect(halfLook(free, true)).toBe('past');
    expect(halfLook(blocked(), true)).toBe('blocked');
    expect(halfLook({ state: 'held' }, false)).toBe('held');
  });

  it('counts the month’s bookings and blocked halves', () => {
    expect(totalsText({ booked: 1, blocked: 0 })).toBe('1 booking');
    expect(totalsText({ booked: 3, blocked: 1 })).toBe('3 bookings · 1 blocked half');
    expect(totalsText({ booked: 0, blocked: 4 })).toBe('0 bookings · 4 blocked halves');
  });
});
