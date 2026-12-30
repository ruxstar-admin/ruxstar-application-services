import { spanText } from '@/features/turf/lib/turf';
import { boardKey, type BoardCell, type BoardColumn, type BoardRow, type BoardState } from '@/lib/booking/board';
import { clockText } from '@/lib/booking/slots';
import type { ApptBoard, BoardAppointment, BoardBlock, BoardStaff } from '@/types/appointments';
import { durationText, type Words } from './appointments';

/** Appointments start on the quarter hour and staff time is held in quarters, so the board has a column for each. */
const STEP = 15;
/** Lengths offered when blocking free time, cut to what is free. */
const BLOCK_LENGTHS = [15, 30, 60, 120];

/** What a cell on the board holds. */
export type BoardHit =
  | { kind: 'booking'; staff: BoardStaff; booking: BoardAppointment }
  | { kind: 'block'; staff: BoardStaff; block: BoardBlock }
  | { kind: 'free'; staff: BoardStaff; startAt: string; past: boolean };

export interface ApptBoardModel {
  rows: BoardRow[];
  columns: BoardColumn[];
  cells: Record<string, BoardCell>;
  /** By `boardKey`; a cell outside the person's hours has none. */
  hits: Record<string, BoardHit>;
}

const clockOf = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const dayStart = (date: string) => Date.parse(`${date}T00:00:00+05:30`);
/** Minutes from the start of `date` in India; past midnight counts on. */
const minuteIn = (date: string, iso: string) => Math.round((Date.parse(iso) - dayStart(date)) / 60_000);
const overlaps = (from: number, to: number, run: { startAt: string; endAt: string }, date: string) => minuteIn(date, run.startAt) < to && from < minuteIn(date, run.endAt);

/** What an appointment or block shows where it starts: a mark and a first name, or the note's first word. */
function labelOf(hit: BoardHit): BoardCell {
  if (hit.kind === 'booking') {
    const { booking } = hit;
    if (booking.status !== 'confirmed') return { state: 'held', label: 'Paying' };
    const name = (booking.patient?.name ?? booking.customerName).trim().split(/\s+/)[0] || 'Booked';
    const mark = booking.arrival === 'arrived' ? '✓ ' : booking.arrival === 'no_show' ? '✗ ' : '';
    return { state: 'booked', label: `${mark}${name}` };
  }
  if (hit.kind === 'block') return { state: 'blocked', label: hit.block.note?.trim().split(/\s+/)[0] || 'Block' };
  return { state: hit.past ? 'past' : 'free' };
}

/** Someone who sees several customers at once gets a row for each; blocked time is on every row. */
const seatRows = (staff: readonly BoardStaff[]) =>
  staff.flatMap((person) => {
    const seats = Math.max(person.seats ?? 1, ...person.bookings.map((b) => b.seat ?? 1));
    if (seats === 1) return [{ key: person.id, label: person.name, person, bookings: person.bookings }];
    return Array.from({ length: seats }, (_, i) => ({
      key: `${person.id}~${i + 1}`,
      label: `${person.name} · ${i + 1} of ${seats}`,
      person,
      bookings: person.bookings.filter((b) => (b.seat ?? 1) === i + 1),
    }));
  });

/** The person a row belongs to. */
export const personOfRow = (rowKey: string) => rowKey.split('~')[0]!;

/**
 * The day's board for `VendorBoard`: stylists or doctors down the side and every quarter hour anyone works across the top.
 * An appointment or block is labelled where it starts and fills the quarters it covers; time outside someone's hours is `closed`.
 */
export function boardModel(board: ApptBoard, now: number): ApptBoardModel {
  const { date } = board;
  const spans = board.staff.flatMap((p) => [...(p.window ? [p.window] : []), ...p.bookings, ...p.blocks]);
  const from = spans.length ? Math.min(...spans.map((s) => minuteIn(date, s.startAt))) : 0;
  const to = spans.length ? Math.max(...spans.map((s) => minuteIn(date, s.endAt))) : 0;
  const first = Math.floor(from / STEP) * STEP;
  const columns: BoardColumn[] = [];
  for (let m = first; m < to; m += STEP) columns.push({ key: clockOf(m), label: clockText(clockOf(m % (24 * 60))) });
  const lanes = seatRows(board.staff);
  const rows = lanes.map(({ key, label, person: p }) => ({
    key,
    label,
    subtitle: [p.window ? spanText(p.window.open, p.window.close) : 'Day off', p.status === 'paused' ? 'Paused' : null].filter(Boolean).join(' · '),
  }));
  const cells: Record<string, BoardCell> = {};
  const hits: Record<string, BoardHit> = {};
  for (const { key: rowKey, person: staff, bookings } of lanes) {
    let last: BoardAppointment | BoardBlock | null = null;
    columns.forEach((col, i) => {
      const m = first + i * STEP;
      const key = boardKey(rowKey, col.key);
      const booking = bookings.find((b) => overlaps(m, m + STEP, b, date));
      const block = booking ? undefined : staff.blocks.find((b) => overlaps(m, m + STEP, b, date));
      const inHours = !!staff.window && overlaps(m, m + STEP, staff.window, date);
      const startAt = new Date(dayStart(date) + m * 60_000).toISOString();
      const hit: BoardHit | null = booking
        ? { kind: 'booking', staff, booking }
        : block
          ? { kind: 'block', staff, block }
          : inHours
            ? { kind: 'free', staff, startAt, past: Date.parse(startAt) <= now }
            : null;
      if (!hit) {
        cells[key] = { state: 'closed' };
        last = null;
        return;
      }
      const run = booking ?? block ?? null;
      const cell = labelOf(hit);
      cells[key] = run && run === last ? { state: cell.state } : cell;
      hits[key] = hit;
      last = run;
    });
  }
  return { rows, columns, cells, hits };
}

/** Why nobody can book someone at a time outside their hours. */
export function closedText(staff: BoardStaff, time: string, words: Words): string {
  if (!staff.window) return `${staff.name} has the day off, or the ${words.place} is closed. Change their hours to take bookings on this day.`;
  return `${staff.name} isn’t working at ${time}. ${words.Staffs} take bookings only within their own hours and the ${words.place}’s.`;
}

/** Why a day has nothing on the board, or null when it has something. */
export function emptyDayText(board: ApptBoard, words: Words): string | null {
  if (!board.staff.length || board.staff.some((p) => p.window || p.bookings.length || p.blocks.length)) return null;
  return `Nobody is working on this day, so there’s nothing to book. Check the ${words.place}’s hours and each ${words.staff}’s.`;
}

/** The states the day's board shows, in legend order. */
export function boardLegend(cells: Readonly<Record<string, BoardCell>>): BoardState[] {
  const seen = new Set(Object.values(cells).map((c) => c.state));
  return (['free', 'booked', 'held', 'blocked', 'past', 'closed'] as const).filter((s) => seen.has(s));
}

/** "6 booked · 2 arrived · 1 no-show · 1 hour blocked". */
export function totalsText(totals: ApptBoard['totals']): string {
  return [
    `${totals.booked} booked`,
    totals.arrived ? `${totals.arrived} arrived` : null,
    totals.noShow ? `${totals.noShow} no-show` : null,
    totals.blockedMinutes ? `${durationText(totals.blockedMinutes)} blocked` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** How long blocking can run from `startAt`: until the next appointment, block or the end of their hours. */
export function freeMinutes(staff: BoardStaff, startAt: string): number {
  const at = Date.parse(startAt);
  const ends = [
    ...(staff.window ? [Date.parse(staff.window.endAt)] : []),
    ...[...staff.bookings, ...staff.blocks].map((r) => Date.parse(r.startAt)).filter((t) => t > at),
  ];
  return ends.length ? Math.max(0, Math.round((Math.min(...ends) - at) / 60_000)) : 0;
}

/** Lengths to block for, up to what is free; the whole free run is last when it isn't one of them. */
export function blockLengths(free: number): number[] {
  const fits = BLOCK_LENGTHS.filter((m) => m <= free);
  return free >= STEP && !fits.includes(free) ? [...fits, free] : fits;
}
