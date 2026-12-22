import type { BoardState } from '@/lib/booking/board';
import { istDayKey } from '@/lib/booking/days';
import type { CalendarDay, DeskCalendar, DeskHallMonth, HalfView, HallSession } from '@/types/halls';
import { HALVES, SESSION_NAME } from './halls';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-22" → "2026-12". */
export const monthOf = (day: string) => day.slice(0, 7);

/** India's current month. */
export const thisMonth = (now: number = Date.now()) => monthOf(istDayKey(now));

/** The month `n` months after `month`. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const at = new Date(Date.UTC(y!, m! - 1 + n, 1));
  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}`;
}

/** "December 2026". */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m! - 1]} ${y}`;
}

/** Every day of a month as `YYYY-MM-DD`. */
export function daysOfMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`);
}

/** The month as weeks from Monday, with null before the 1st and after the last day. */
export function monthWeeks(month: string): (string | null)[][] {
  const days = daysOfMonth(month);
  const lead = (new Date(`${days[0]}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** The day of the month, "2026-12-05" → "5". */
export const dayNumber = (day: string) => String(Number(day.slice(8, 10)));

/** The months a customer can page through: this one to the one `bookAheadDays` from today. */
export function monthRange(bookAheadDays: number, now: number = Date.now()): { first: string; last: string } {
  return { first: thisMonth(now), last: thisMonth(now + bookAheadDays * 86_400_000) };
}

export type DayLook = 'closed' | 'full' | 'some' | 'free';

/** How a day looks on the customer's calendar: not bookable, every session gone, some free, or all free. */
export function dayLook(day: CalendarDay | undefined): DayLook {
  if (!day || !day.bookable || !day.sessions.length) return 'closed';
  const free = day.sessions.filter((s) => s.free).length;
  if (!free) return 'full';
  return free === day.sessions.length ? 'free' : 'some';
}

/** The sessions still free on a day. */
export const freeSessions = (day: CalendarDay | undefined) => (day?.bookable ? day.sessions.filter((s) => s.free) : []);

/** The first bookable day of the calendar with a free session, for opening on it. */
export const firstFreeDay = (days: readonly CalendarDay[]) => days.find((d) => freeSessions(d).length > 0)?.date ?? null;

// The desk.

export type DeskDay = DeskHallMonth['days'][number];

/** Bookings on a day: one per booking, a full day counted once. */
export function bookingsOn(day: DeskDay): NonNullable<HalfView['booking']>[] {
  const out: NonNullable<HalfView['booking']>[] = [];
  for (const half of [day.am, day.pm]) if (half.booking && !out.some((b) => b.id === half.booking!.id)) out.push(half.booking);
  return out;
}

/** The sessions the hall offers that can be blocked: every half they take is free. */
export function blockable(hall: Pick<DeskHallMonth, 'sessions'>, day: DeskDay): HallSession[] {
  return hall.sessions.map((s) => s.session).filter((s) => HALVES[s].every((h) => day[h].state === 'free'));
}

/** The sessions that can be unblocked: every half they take is blocked. */
export function unblockable(day: DeskDay): HallSession[] {
  const out: HallSession[] = [];
  if (day.am.state === 'blocked' && day.pm.state === 'blocked') out.push('full_day');
  if (day.am.state === 'blocked') out.push('morning');
  if (day.pm.state === 'blocked') out.push('evening');
  return out;
}

/** What a half of the day shows on the desk. */
export function halfText(half: HalfView): string {
  switch (half.state) {
    case 'free':
      return 'Free';
    case 'held':
      return 'Someone is paying';
    case 'blocked':
      return half.note ? `Blocked: ${half.note}` : 'Blocked';
    case 'booked': {
      const b = half.booking;
      if (!b) return 'Booked';
      const who = `#${b.orderNo} ${b.customerName}`;
      const session = half.session ? ` · ${SESSION_NAME[half.session]}` : '';
      return b.overdue ? `${who}${session} · balance overdue` : `${who}${session}`;
    }
  }
}

/** How a half is drawn on the desk grid; free halves of days gone by are past. */
export const halfLook = (half: Pick<HalfView, 'state'>, past: boolean): BoardState => (half.state === 'free' && past ? 'past' : half.state);

/** "3 bookings · 2 blocked halves". */
export function totalsText(totals: DeskCalendar['totals']): string {
  const booked = `${totals.booked} ${totals.booked === 1 ? 'booking' : 'bookings'}`;
  return totals.blocked ? `${booked} · ${totals.blocked} blocked ${totals.blocked === 1 ? 'half' : 'halves'}` : booked;
}

/** Days of a hall's month with something on them, for the list under the grid. */
export const busyDays = (hall: Pick<DeskHallMonth, 'days'>) => hall.days.filter((d) => d.am.state !== 'free' || d.pm.state !== 'free');
