import type { Ionicons } from '@expo/vector-icons';
import { dayText } from '@/features/events/lib/events';
import { spanText } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import type { RefundTier } from '@/lib/booking/refund';
import { fromIst } from '@/lib/dates';
import type {
  AddOnView,
  ChargeKind,
  Food,
  HallAmenity,
  HallBooking,
  HallBookingStatus,
  HallDeposit,
  HallPaymentKind,
  HallRefundRule,
  HallSession,
  HallView,
  PackageKind,
  PackageView,
  SessionView,
  VisitStatus,
  VenueCharges,
} from '@/types/halls';

type Icon = keyof typeof Ionicons.glyphMap;
type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

const DAY_MS = 86_400_000;

export const SESSIONS: readonly HallSession[] = ['morning', 'evening', 'full_day'];
export const SESSION_NAME: Record<HallSession, string> = { morning: 'Morning', evening: 'Evening', full_day: 'Full day' };
/** The halves of the day each session takes. */
export const HALVES: Record<HallSession, ('am' | 'pm')[]> = { morning: ['am'], evening: ['pm'], full_day: ['am', 'pm'] };

export const AMENITY: Record<HallAmenity, { label: string; icon: Icon }> = {
  parking: { label: 'Parking', icon: 'car-outline' },
  valet: { label: 'Valet parking', icon: 'key-outline' },
  air_conditioning: { label: 'Air conditioning', icon: 'snow-outline' },
  power_backup: { label: 'Power backup', icon: 'flash-outline' },
  wheelchair: { label: 'Wheelchair access', icon: 'accessibility-outline' },
  lift: { label: 'Lift', icon: 'swap-vertical-outline' },
  stage: { label: 'Stage', icon: 'easel-outline' },
  sound_system: { label: 'Sound system', icon: 'musical-notes-outline' },
  dining_hall: { label: 'Dining hall', icon: 'restaurant-outline' },
  kitchen: { label: 'Kitchen', icon: 'flame-outline' },
  bridal_room: { label: 'Bridal room', icon: 'rose-outline' },
  guest_rooms: { label: 'Guest rooms', icon: 'bed-outline' },
  lawn: { label: 'Lawn', icon: 'leaf-outline' },
  wifi: { label: 'Wi-Fi', icon: 'wifi-outline' },
};
export const AMENITIES = Object.keys(AMENITY) as HallAmenity[];

export const FOOD: Record<Food, string> = { veg: 'Veg', non_veg: 'Non-veg', both: 'Veg and non-veg' };
export const FOODS = Object.keys(FOOD) as Food[];
export const PACKAGE_KIND: Record<PackageKind, string> = { hall_only: 'Hall Only', catering: 'With catering' };

export const VENUE_STATUS: Record<'draft' | 'live' | 'removed', { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'warning' },
  live: { label: 'Live', tone: 'success' },
  removed: { label: 'Taken down', tone: 'error' },
};

export const BOOKING_STATUS: Record<HallBookingStatus, { label: string; tone: Tone }> = {
  awaiting_payment: { label: 'Not paid yet', tone: 'warning' },
  confirmed: { label: 'Booked', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const VISIT_STATUS: Record<VisitStatus, { label: string; tone: Tone }> = {
  requested: { label: 'Asked', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'success' },
  declined: { label: 'Declined', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const PAYMENT_KIND: Record<HallPaymentKind, string> = { advance: 'Advance', balance: 'Balance', full: 'Paid in full' };

/** "From ₹30,000", or why it can't be booked. */
export const priceFromText = (priceFrom: number | null) => (priceFrom === null ? 'Not taking bookings' : `From ${money(priceFrom)}`);

/** "300 seated · 500 floating". */
export const capacityText = (hall: Pick<HallView, 'seated' | 'floating'>) => `${hall.seated} seated · ${hall.floating} floating`;

/** "Up to 500 guests". */
export const guestsUpTo = (capacity: number) => (capacity > 0 ? `Up to ${capacity} guest${capacity === 1 ? '' : 's'}` : 'No halls yet');

/** "Evening · 6–11:30 pm". */
export const sessionText = (s: Pick<SessionView, 'session' | 'start' | 'end'>) => `${SESSION_NAME[s.session]} · ${spanText(s.start, s.end)}`;

/** "₹30,000, ₹40,000 on weekends". */
export const sessionPriceText = (s: Pick<SessionView, 'price' | 'weekendPrice'>) =>
  s.weekendPrice !== null && s.weekendPrice !== s.price ? `${money(s.price)}, ${money(s.weekendPrice)} on weekends` : money(s.price);

/** "Veg · ₹650 a plate, at least 200 plates", or what a hall-only package is. */
export function packageText(p: Pick<PackageView, 'kind' | 'food' | 'platePrice' | 'minPlates'>): string {
  if (p.kind === 'hall_only') return 'The hall alone, no food';
  const parts = [p.food ? FOOD[p.food] : null, p.platePrice !== null ? `${money(p.platePrice)} a plate` : null].filter(Boolean);
  const text = parts.join(' · ');
  return p.minPlates ? `${text}, at least ${p.minPlates} plates` : text;
}

/** Saturday or Sunday, by the day's own calendar date. */
export const isWeekendDay = (day: string) => {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6;
};

/** A session's price on a day: the weekend price on Saturday and Sunday when there is one, else the base price. */
export function priceOn(s: Pick<SessionView, 'price' | 'weekendPrice'>, day: string): { price: number; weekend: boolean } {
  const weekend = isWeekendDay(day) && s.weekendPrice !== null;
  return { price: weekend ? s.weekendPrice! : s.price, weekend };
}

/** The moment a session starts on `day`, in India. "24:00" is the midnight that ends the day. */
export function sessionStartAt(day: string, clock: string): string {
  if (clock !== '24:00') return fromIst(day, clock);
  return new Date(Date.parse(fromIst(day, '00:00')) + DAY_MS).toISOString();
}

/** Plates charged with a package: the guests, or the package's minimum when that's more. None for the hall alone. */
export function platesFor(pkg: Pick<PackageView, 'kind' | 'minPlates'> | null | undefined, guests: number | null | undefined): number {
  if (!pkg || pkg.kind !== 'catering') return 0;
  return Math.max(guests ?? 0, pkg.minPlates ?? 0);
}

export const CHARGE_LABEL: Record<ChargeKind, string> = { electricity: 'Electricity', cleaning: 'Cleaning' };

/** What the venue adds to every booking. */
export const chargesOf = (c?: VenueCharges): { kind: ChargeKind; price: number }[] =>
  (['electricity', 'cleaning'] as const).flatMap((kind) => (c?.[kind] ? [{ kind, price: c[kind] }] : []));

/** When a deposit goes back, the same words as the website. */
export const DEPOSIT_RULE = 'It comes back 48 hours after the event, unless Ruxstar agrees there was damage.';

/** Where a booking's deposit stands, for the customer or the venue. */
export function depositText(d: HallDeposit, viewer: 'customer' | 'desk'): string {
  const customer = viewer === 'customer';
  const who = customer ? 'The venue' : 'You';
  const to = customer ? 'to how you paid' : 'to the customer';
  if (d.state === 'due') return `${money(d.amount)} to pay. ${DEPOSIT_RULE}`;
  if (d.state === 'held')
    return d.returnAt ? `Ruxstar holds ${money(d.amount)}. It goes back on ${dayText(d.returnAt)}, unless Ruxstar agrees there was damage.` : `Ruxstar holds ${money(d.amount)}. ${DEPOSIT_RULE}`;
  if (d.state === 'claimed') return `${who} asked to keep ${d.claim ? `${money(d.claim.amount)} for damage: “${d.claim.reason}”` : 'part of it for damage'}. Ruxstar is checking and will decide.`;
  const note = d.note ? ` Ruxstar’s note: “${d.note}”` : '';
  if (d.kept <= 0) return `${money(d.amount)} went back ${to}.${note}`;
  const back = d.amount - d.kept;
  return `${who} kept ${money(d.kept)} for damage${back > 0 ? ` and ${money(back)} went back ${to}` : ''}.${note}`;
}

/** What the first checkout asks for: the deposit goes with the last payment, so with this one when there is no balance. */
export const firstPayment = (b: Pick<HallBooking, 'payment' | 'deposit'>) =>
  b.payment.advance + (b.payment.balance === 0 && b.deposit?.state === 'due' ? b.deposit.amount : 0);

export interface HallQuote {
  hall: number;
  catering: number;
  plates: number;
  addOns: number;
  items: number;
  discount: number;
  platformFee: number;
  total: number;
}

/** What a pick costs: the session, the plates, the add-ons, less the coupon, plus the platform fee. */
export function hallQuote(input: {
  hallPrice: number;
  pkg?: Pick<PackageView, 'kind' | 'platePrice' | 'minPlates'> | null;
  guests?: number | null;
  addOns?: readonly Pick<AddOnView, 'price'>[];
  services?: readonly { price: number }[];
  charges?: VenueCharges;
  discount?: number;
  platformFee: number;
}): HallQuote {
  const plates = platesFor(input.pkg, input.guests);
  const catering = plates * (input.pkg?.platePrice ?? 0);
  const addOns = (input.addOns ?? []).reduce((sum, a) => sum + a.price, 0);
  const services = (input.services ?? []).reduce((sum, s) => sum + s.price, 0);
  const items = input.hallPrice + catering + addOns + services + chargesOf(input.charges).reduce((sum, c) => sum + c.price, 0);
  const discount = Math.min(input.discount ?? 0, items);
  return { hall: input.hallPrice, catering, plates, addOns, items, discount, platformFee: input.platformFee, total: items - discount + input.platformFee };
}

export interface PaymentSplit {
  /** Paid online now, the platform fee included. */
  now: number;
  /** Paid online before the event; 0 when it's all paid now. */
  later: number;
  /** When `later` is due; null when it's all paid now. */
  dueAt: string | null;
}

/**
 * How the API splits a booking: the platform fee and `advancePercent` of the rest now, the rest `balanceDueDays` before
 * the event. Everything now when the event is nearer than that, or the venue asks for it all.
 */
export function paymentSplit(
  quote: Pick<HallQuote, 'items' | 'discount' | 'platformFee'>,
  terms: { advancePercent: number; balanceDueDays: number },
  startAt: string,
  now: number = Date.now(),
): PaymentSplit {
  const supply = quote.items - quote.discount;
  const total = supply + quote.platformFee;
  const dueAt = Date.parse(startAt) - terms.balanceDueDays * DAY_MS;
  const later = terms.advancePercent < 100 && now < dueAt ? supply - Math.round((supply * terms.advancePercent) / 100) : 0;
  if (later <= 0) return { now: total, later: 0, dueAt: null };
  return { now: total - later, later, dueAt: new Date(dueAt).toISOString() };
}

/** The venue's refund rule as tiers for `RefundLine`: whole days before the event. */
export function refundTiers(rule: HallRefundRule): RefundTier[] {
  const full = { hoursBefore: rule.fullDays * 24, percent: 100 };
  return rule.halfPercent > 0 && rule.halfDays < rule.fullDays ? [full, { hoursBefore: rule.halfDays * 24, percent: rule.halfPercent }] : [full];
}

/** The share of what was paid that cancelling now gives back, as the API works it out. */
export function refundPercent(rule: HallRefundRule, startAt: string, now: number = Date.now()): number {
  const left = Date.parse(startAt) - now;
  if (left <= 0) return 0;
  if (left >= rule.fullDays * DAY_MS) return 100;
  if (rule.halfDays < rule.fullDays && left >= rule.halfDays * DAY_MS) return rule.halfPercent;
  return 0;
}

/** What cancelling gives back out of what was paid. */
export const refundAmount = (paid: number, percent: number) => Math.round((paid * percent) / 100);

/** The sentence above the customer's Cancel: what comes back, by the API's `refundIfCancelled`. */
export function cancelRefundText(b: Pick<HallBooking, 'status' | 'payment' | 'refundIfCancelled' | 'deposit'>): string {
  const deposit = b.deposit?.state === 'held' ? ` The ${money(b.deposit.amount)} deposit comes back in full.` : '';
  if (b.status === 'awaiting_payment') return 'Nothing has been paid yet. The date goes back to the venue.';
  const r = b.refundIfCancelled;
  if (!r || r.amount <= 0) return `Cancelling now gives nothing back of the ${money(b.payment.paid)} you’ve paid.${deposit}`;
  if (r.percent >= 100) return `You get back everything you’ve paid: ${money(r.amount)}.${deposit}`;
  return `You get back ${r.percent}% of what you’ve paid: ${money(r.amount)} of ${money(b.payment.paid)}.${deposit}`;
}

/** "Sat, 21 Nov · Evening · 6 pm–11:30 pm". */
export const bookingWhen = (b: Pick<HallBooking, 'startAt' | 'session' | 'start' | 'end'>) => `${dayText(b.startAt)} · ${sessionText(b)}`;

/** How a booking stands, for the customer or the venue's desk. */
export function bookingState(b: Pick<HallBooking, 'status' | 'cancelledBy' | 'unpaidBalance'>, viewer: 'customer' | 'desk'): string | null {
  if (b.status !== 'cancelled') return null;
  if (b.cancelledBy === 'customer') return viewer === 'customer' ? 'You cancelled' : 'The customer cancelled';
  if (b.cancelledBy === 'venue') {
    if (b.unpaidBalance) return 'Cancelled: the balance wasn’t paid';
    return viewer === 'customer' ? 'The venue cancelled' : 'You cancelled';
  }
  if (b.cancelledBy === 'ruxstar') return 'Cancelled by Ruxstar';
  return null;
}

/** The one line about money still to pay, or null when nothing is. */
export function balanceText(p: HallBooking['payment'], deposit?: HallDeposit | null): string | null {
  if (p.due <= 0) return null;
  const what = deposit?.state === 'due' ? 'Balance and deposit' : 'Balance';
  if (p.overdue) return `${what} of ${money(p.due)} ${deposit?.state === 'due' ? 'are' : 'is'} overdue`;
  return p.balanceDueAt ? `${what} of ${money(p.due)} due by ${dayText(p.balanceDueAt)}` : `${what} of ${money(p.due)} to pay`;
}

/** "Sat, 21 Nov · 11 am–12 pm" from a day and two clocks. */
export const visitWhen = (date: string, from: string, to: string) => `${dayText(fromIst(date, '12:00'))} · ${spanText(from, to)}`;
