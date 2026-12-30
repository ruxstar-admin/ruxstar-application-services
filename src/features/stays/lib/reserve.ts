import type { RoomAsk, RoomAvailability, RoomPrices, RoomView, StayPick, StayUnit, StaysRules } from '@/types/stays';

/** How a room is let, months first. */
export const unitsOf = (prices: RoomPrices): StayUnit[] => (['month', 'night'] as const).filter((u) => prices[u] !== null);

/** The most months or nights one reservation can pay for now. */
export const maxUnits = (unit: StayUnit, rules: Pick<StaysRules, 'maxMonths' | 'maxNights'>) => Math.max(1, unit === 'month' ? rules.maxMonths : rules.maxNights);

/** Keeps a count of months or nights inside 1 and the rules' most. */
export const clampUnits = (n: number, unit: StayUnit, rules: Pick<StaysRules, 'maxMonths' | 'maxNights'>) =>
  Math.min(Math.max(1, Math.floor(n) || 1), maxUnits(unit, rules));

/** What a reservation of `room` takes: one bed of a shared room, or the whole room. */
export type Spot = { kind: 'bed'; bedId: string } | { kind: 'whole' };

/** The body for availability, offers and reserving: months only for a monthly stay, nights only for nights. */
export function stayPickOf(moveIn: string, unit: StayUnit, units: number, spot?: Spot | null): StayPick {
  return {
    moveIn,
    stay: unit,
    ...(unit === 'month' ? { months: units } : { nights: units }),
    ...(spot?.kind === 'bed' ? { bedId: spot.bedId } : spot?.kind === 'whole' ? { whole: true } : {}),
  };
}

/** Free beds of a room for the stay asked about. A paused room has none. */
export const freeBeds = (room: Pick<RoomAvailability, 'beds' | 'status'>) => (room.status === 'paused' ? [] : room.beds.filter((b) => b.state === 'free'));

/** What a spot costs for the stay, before coupons and the fee; null when it can't be had. */
export function spotTotal(room: Pick<RoomAvailability, 'kind' | 'bedTotal' | 'roomTotal'>, spot: Spot | null): number | null {
  if (!spot) return null;
  if (room.kind === 'private' || spot.kind === 'whole') return room.roomTotal;
  return room.bedTotal;
}

/** Whether a picked spot is still free in fresh availability; a whole room needs every bed. */
export function spotFree(room: RoomAvailability | undefined, spot: Spot | null): boolean {
  if (!room || !spot || room.status === 'paused') return false;
  if (room.kind === 'private' || spot.kind === 'whole') return room.roomTotal !== null;
  return room.beds.some((b) => b.id === spot.bedId && b.state === 'free');
}

/** A private room is always whole; a shared one can be whole only when the owner allows it. */
export const canTakeWhole = (room: Pick<RoomView, 'kind' | 'wholeRoom'>) => room.kind === 'private' || room.wholeRoom;

export interface StayPrice {
  items: number;
  discount: number;
  fee: number;
  total: number;
}

/** The reservation's price the way the API works it out: the stay, less the coupon, plus the platform fee once. */
export function stayPrice(items: number, platformFee: number, discount = 0): StayPrice {
  const safe = Math.max(0, items);
  const off = Math.min(Math.max(discount, 0), safe);
  const fee = safe > 0 ? platformFee : 0;
  return { items: safe, discount: off, fee, total: safe - off + fee };
}

/** Beds one reservation can take. */
export const MAX_PICKED_BEDS = 20;

/** What's picked in one room: some beds, or all of it. A private room is always whole. */
export interface RoomChoice {
  roomId: string;
  bedIds: string[];
  whole: boolean;
}

export interface PricedChoice {
  room: RoomAvailability;
  whole: boolean;
  beds: { id: string; label: string }[];
  items: number;
}

/** A room's picks with their price for the stay; null once any of them is taken. */
export function pricedChoice(choice: RoomChoice, rooms: readonly RoomAvailability[]): PricedChoice | null {
  const room = rooms.find((r) => r.id === choice.roomId);
  if (!room) return null;
  const whole = room.kind === 'private' || choice.whole;
  const spots: Spot[] = whole ? [{ kind: 'whole' }] : choice.bedIds.map((bedId) => ({ kind: 'bed', bedId }));
  if (!spots.length || !spots.every((s) => spotFree(room, s))) return null;
  const totals = spots.map((s) => spotTotal(room, s));
  if (totals.some((t) => t === null)) return null;
  return { room, whole, beds: whole ? room.beds : room.beds.filter((b) => choice.bedIds.includes(b.id)), items: totals.reduce<number>((sum, t) => sum + t!, 0) };
}

/** Taps a bed: picked, or let go. The room leaves the picks with its last bed. */
export function toggleBed(choices: readonly RoomChoice[], roomId: string, bedId: string): RoomChoice[] {
  const had = choices.find((c) => c.roomId === roomId);
  const beds = had && !had.whole ? had.bedIds : [];
  const bedIds = beds.includes(bedId) ? beds.filter((b) => b !== bedId) : [...beds, bedId];
  return [...choices.filter((c) => c.roomId !== roomId), ...(bedIds.length ? [{ roomId, bedIds, whole: false }] : [])];
}

/** Picks a whole room, or lets it go. */
export function toggleRoom(choices: readonly RoomChoice[], roomId: string): RoomChoice[] {
  const had = choices.find((c) => c.roomId === roomId);
  return [...choices.filter((c) => c.roomId !== roomId), ...(had?.whole ? [] : [{ roomId, bedIds: [], whole: true }])];
}

export const askOf = (p: PricedChoice): RoomAsk => ({
  roomId: p.room.id,
  ...(p.room.kind === 'private' ? {} : p.whole ? { whole: true } : { bedIds: p.beds.map((b) => b.id) }),
});

/** What in a choice can't be had any more: "Room 101 bed B". */
export function goneText(choice: RoomChoice, rooms: readonly RoomAvailability[]): string {
  const room = rooms.find((r) => r.id === choice.roomId);
  if (!room) return 'A room';
  const taken = room.beds.filter((b) => choice.bedIds.includes(b.id) && b.state !== 'free').map((b) => b.label);
  return taken.length ? `${room.name} bed ${taken.join(', ')}` : room.name;
}
