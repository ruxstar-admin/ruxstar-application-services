import { paiseOf } from '@/features/events/lib/events';
import { clockText } from '@/lib/booking/slots';
import type {
  AddOnInput,
  AddOnView,
  Food,
  HallAmenity,
  HallInput,
  HallSession,
  HallsRuleSettings,
  HallView,
  PackageInput,
  PackageKind,
  PackageView,
  VendorVenue,
  VenueSetupInput,
  VisitInput,
} from '@/types/halls';
import { SESSIONS } from './halls';
import { serviceDrafts, serviceInputs, type ServiceDraft } from './services';

/** ₹5,00,000 for a session, ₹10,000 a plate and ₹2,00,000 for an add-on, in paise. */
const MAX_SESSION_PRICE = 5_00_000_00;
const MAX_PLATE_PRICE = 10_000_00;
const MAX_ADD_ON_PRICE = 2_00_000_00;
const MAX_GUESTS = 100_000;
const PINCODE = /^[1-9][0-9]{5}$/;
const PHONE = /^[6-9][0-9]{9}$/;

const rupees = (paise: number) => String(paise / 100);
const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h! * 60 + m!;
};
const wholeOf = (text: string) => (/^\d{1,6}$/.test(text.trim()) ? Number(text.trim()) : null);
const inRange = (paise: number | null, max: number) => paise !== null && paise >= 100 && paise <= max;

const quarter = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Quarter hours a session can start at. */
export const START_CLOCKS = Array.from({ length: 96 }, (_, i) => quarter(i * 15)).map((key) => ({ key, label: clockText(key) }));
/** Quarter hours a session can end at, midnight at the end of the day last. */
export const END_CLOCKS = [...START_CLOCKS.slice(1), { key: '24:00', label: 'Midnight' }];

// The venue.

export interface VenueDraft {
  name: string;
  description: string;
  address: string;
  city: string;
  pincode: string;
  amenities: HallAmenity[];
  advancePercent: number;
  balanceDueDays: number;
  fullDays: number;
  halfDays: number;
  /** Rupees; blank when included in the price, or no deposit. */
  electricity: string;
  cleaning: string;
  deposit: string;
}

const EXTRAS = ['electricity', 'cleaning', 'deposit'] as const;
const rupeesOrBlank = (paise: number | null | undefined) => (paise ? rupees(paise) : '');
const extraOf = (text: string) => (text.trim() ? paiseOf(text) : null);

export const emptyVenue = (rules: Pick<HallsRuleSettings, 'advancePercent' | 'balanceDueDays' | 'refundFullDays' | 'refundHalfDays'>): VenueDraft => ({
  name: '',
  description: '',
  address: '',
  city: '',
  pincode: '',
  amenities: [],
  advancePercent: rules.advancePercent,
  balanceDueDays: rules.balanceDueDays,
  fullDays: rules.refundFullDays,
  halfDays: rules.refundHalfDays,
  electricity: '',
  cleaning: '',
  deposit: '',
});

export const venueDraftOf = (v: VendorVenue): VenueDraft => ({
  name: v.name,
  description: v.description ?? '',
  address: v.venue.address,
  city: v.venue.city,
  pincode: v.venue.pincode ?? '',
  amenities: [...v.amenities],
  advancePercent: v.terms.advancePercent,
  balanceDueDays: v.terms.balanceDueDays,
  fullDays: v.refunds.fullDays,
  halfDays: v.refunds.halfDays,
  electricity: rupeesOrBlank(v.charges?.electricity),
  cleaning: rupeesOrBlank(v.charges?.cleaning),
  deposit: rupeesOrBlank(v.deposit),
});

export type VenueErrors = Partial<Record<'name' | 'address' | 'city' | 'pincode' | 'advance' | 'balance' | 'refunds' | 'electricity' | 'cleaning' | 'deposit', string>>;

export function venueErrors(
  d: VenueDraft,
  rules: Pick<HallsRuleSettings, 'minAdvancePercent' | 'maxAdvancePercent' | 'minBalanceDueDays' | 'maxBalanceDueDays' | 'minFullDays' | 'maxFullDays'>,
): VenueErrors {
  const e: VenueErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 80) e.name = 'Give the venue a name of 2 to 80 letters.';
  if (d.address.trim().length < 5) e.address = 'Add the address guests should come to.';
  if (d.city.trim().length < 2) e.city = 'Add the city.';
  if (d.pincode.trim() && !PINCODE.test(d.pincode.trim())) e.pincode = 'A pincode is 6 digits.';
  if (d.advancePercent < rules.minAdvancePercent || d.advancePercent > rules.maxAdvancePercent)
    e.advance = `The advance can be from ${rules.minAdvancePercent}% to ${rules.maxAdvancePercent}%.`;
  if (d.balanceDueDays < rules.minBalanceDueDays || d.balanceDueDays > rules.maxBalanceDueDays)
    e.balance = `The balance can be due from ${rules.minBalanceDueDays} to ${rules.maxBalanceDueDays} days before the event.`;
  if (d.fullDays < rules.minFullDays || d.fullDays > rules.maxFullDays) e.refunds = `The full refund can be from ${rules.minFullDays} to ${rules.maxFullDays} days before.`;
  else if (d.halfDays > d.fullDays) e.refunds = 'The part refund has to be closer to the event than the full one.';
  for (const f of EXTRAS) if (d[f].trim() && !inRange(paiseOf(d[f]), MAX_ADD_ON_PRICE)) e[f] = 'From ₹1 to ₹2,00,000, or leave it blank.';
  return e;
}

export const toVenueInput = (d: VenueDraft): VenueSetupInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  venue: { address: d.address.trim(), city: d.city.trim(), pincode: d.pincode.trim() || null },
  amenities: d.amenities,
  advancePercent: d.advancePercent,
  balanceDueDays: d.balanceDueDays,
  refunds: { fullDays: d.fullDays, halfDays: d.halfDays },
  charges: { electricity: extraOf(d.electricity), cleaning: extraOf(d.cleaning) },
  deposit: extraOf(d.deposit),
});

// A hall.

export interface SessionDraft {
  on: boolean;
  start: string;
  end: string;
  price: string;
  /** Blank for the same price every day. */
  weekendPrice: string;
}

export interface HallDraft {
  name: string;
  description: string;
  seated: string;
  floating: string;
  sessions: Record<HallSession, SessionDraft>;
  paused: boolean;
}

const DEFAULT_TIMES: Record<HallSession, { start: string; end: string }> = {
  morning: { start: '09:00', end: '15:00' },
  evening: { start: '18:00', end: '23:30' },
  full_day: { start: '09:00', end: '23:30' },
};

const offSession = (session: HallSession): SessionDraft => ({ on: false, ...DEFAULT_TIMES[session], price: '', weekendPrice: '' });

export const emptyHall = (): HallDraft => ({
  name: '',
  description: '',
  seated: '',
  floating: '',
  sessions: { morning: offSession('morning'), evening: offSession('evening'), full_day: offSession('full_day') },
  paused: false,
});

export function hallDraftOf(h: HallView): HallDraft {
  const sessions = { morning: offSession('morning'), evening: offSession('evening'), full_day: offSession('full_day') };
  for (const s of h.sessions) {
    sessions[s.session] = { on: true, start: s.start, end: s.end, price: rupees(s.price), weekendPrice: s.weekendPrice === null ? '' : rupees(s.weekendPrice) };
  }
  return { name: h.name, description: h.description ?? '', seated: String(h.seated), floating: String(h.floating), sessions, paused: h.status === 'paused' };
}

export type HallErrors = Partial<Record<'name' | 'seated' | 'floating' | 'sessions' | `${HallSession}`, string>>;

export function hallErrors(d: HallDraft): HallErrors {
  const e: HallErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 80) e.name = 'Give the hall a name of 2 to 80 letters.';
  const seated = wholeOf(d.seated);
  const floating = wholeOf(d.floating);
  if (seated === null || seated < 1 || seated > MAX_GUESTS) e.seated = 'Enter how many guests it seats.';
  if (floating === null || floating < 1 || floating > MAX_GUESTS) e.floating = 'Enter how many guests it takes standing.';
  else if (seated !== null && floating < seated) e.floating = 'Floating capacity is at least the seated capacity.';
  const on = SESSIONS.filter((s) => d.sessions[s].on);
  if (!on.length) e.sessions = 'Offer at least one session.';
  for (const s of on) {
    const x = d.sessions[s];
    if (x.start === '24:00' || minutesOf(x.end) <= minutesOf(x.start)) e[s] = 'It has to end after it starts.';
    else if (!inRange(paiseOf(x.price), MAX_SESSION_PRICE)) e[s] = 'Enter the price, from ₹1 to ₹5,00,000.';
    else if (x.weekendPrice.trim() && !inRange(paiseOf(x.weekendPrice), MAX_SESSION_PRICE)) e[s] = 'Enter the weekend price, from ₹1 to ₹5,00,000, or leave it blank.';
  }
  return e;
}

export const toHallInput = (d: HallDraft): HallInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  seated: wholeOf(d.seated) ?? 0,
  floating: wholeOf(d.floating) ?? 0,
  sessions: SESSIONS.filter((s) => d.sessions[s].on).map((s) => {
    const x = d.sessions[s];
    return { session: s, start: x.start, end: x.end, price: paiseOf(x.price) ?? 0, weekendPrice: x.weekendPrice.trim() ? paiseOf(x.weekendPrice) : null };
  }),
  status: d.paused ? 'paused' : 'live',
});

// A package.

export interface PackageDraft {
  kind: PackageKind;
  name: string;
  food: Food | null;
  platePrice: string;
  minPlates: string;
  menu: string;
  paused: boolean;
  services: ServiceDraft[];
}

export const emptyPackage = (): PackageDraft => ({ kind: 'catering', name: '', food: null, platePrice: '', minPlates: '', menu: '', paused: false, services: serviceDrafts() });

export const packageDraftOf = (p: PackageView): PackageDraft => ({
  kind: p.kind,
  name: p.name,
  food: p.food,
  platePrice: p.platePrice === null ? '' : rupees(p.platePrice),
  minPlates: p.minPlates === null ? '' : String(p.minPlates),
  menu: p.menu ?? '',
  paused: p.status === 'paused',
  services: serviceDrafts(p.services),
});

export type PackageErrors = Partial<Record<'name' | 'food' | 'platePrice' | 'minPlates' | 'menu', string>>;

export function packageErrors(d: PackageDraft): PackageErrors {
  const e: PackageErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 80) e.name = 'Give the package a name of 2 to 80 letters.';
  if (d.menu.trim().length > 2000) e.menu = 'Keep the menu under 2,000 letters.';
  if (d.kind !== 'catering') return e;
  if (!d.food) e.food = 'Say whether the food is veg, non-veg or both.';
  if (!inRange(paiseOf(d.platePrice), MAX_PLATE_PRICE)) e.platePrice = 'Enter the price per plate, from ₹1 to ₹10,000.';
  const min = d.minPlates.trim() ? wholeOf(d.minPlates) : 0;
  if (min === null || min > MAX_GUESTS) e.minPlates = 'Enter the fewest plates charged, or leave it blank.';
  return e;
}

export function toPackageInput(d: PackageDraft): PackageInput {
  const base = { kind: d.kind, name: d.name.trim(), menu: d.menu.trim() || null, status: d.paused ? ('paused' as const) : ('live' as const), services: serviceInputs(d.services) };
  if (d.kind !== 'catering') return { ...base, food: null, platePrice: null, minPlates: null };
  const min = wholeOf(d.minPlates);
  return { ...base, food: d.food, platePrice: paiseOf(d.platePrice), minPlates: min && min > 0 ? min : null };
}

// An add-on.

export interface AddOnDraft {
  name: string;
  description: string;
  price: string;
  paused: boolean;
}

export const emptyAddOn = (): AddOnDraft => ({ name: '', description: '', price: '', paused: false });

export const addOnDraftOf = (a: AddOnView): AddOnDraft => ({ name: a.name, description: a.description ?? '', price: rupees(a.price), paused: a.status === 'paused' });

export type AddOnErrors = Partial<Record<'name' | 'description' | 'price', string>>;

export function addOnErrors(d: AddOnDraft): AddOnErrors {
  const e: AddOnErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 80) e.name = 'Give the add-on a name of 2 to 80 letters.';
  if (d.description.trim().length > 500) e.description = 'Keep it under 500 letters.';
  if (!inRange(paiseOf(d.price), MAX_ADD_ON_PRICE)) e.price = 'Enter the price, from ₹1 to ₹2,00,000.';
  return e;
}

export const toAddOnInput = (d: AddOnDraft): AddOnInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  price: paiseOf(d.price) ?? 0,
  status: d.paused ? 'paused' : 'live',
});

// Booking: how many guests.

/** Why the guest count can't be booked, or null. Catering needs it; nothing can bring more than the hall takes standing. */
export function guestsProblem(text: string, catering: boolean, floating: number): string | null {
  const trimmed = text.trim();
  if (!trimmed) return catering ? 'Say how many guests are coming: catering is priced by the plate.' : null;
  const guests = wholeOf(trimmed);
  if (guests === null || guests < 1) return 'Enter the number of guests.';
  if (guests > floating) return `This hall takes up to ${floating} guests. Pick a bigger hall or fewer guests.`;
  return null;
}

export const guestsOf = (text: string) => {
  const n = wholeOf(text);
  return n && n > 0 ? n : null;
};

// A site visit.

export interface VisitDraft {
  date: string;
  from: string;
  to: string;
  phone: string;
  message: string;
}

export const emptyVisit = (date: string): VisitDraft => ({ date, from: '11:00', to: '12:00', phone: '', message: '' });

export type VisitErrors = Partial<Record<'date' | 'time' | 'phone' | 'message', string>>;

/** `today` is India's day; a visit is on it or later, and ends after it starts. */
export function visitErrors(d: VisitDraft, today: string): VisitErrors {
  const e: VisitErrors = {};
  if (!d.date || d.date < today) e.date = 'Pick a day from today on.';
  if (minutesOf(d.to) <= minutesOf(d.from)) e.time = 'The visit has to end after it starts.';
  const phone = d.phone.replace(/\D/g, '');
  if (phone && !PHONE.test(phone)) e.phone = 'Enter a 10-digit mobile number, or leave it blank to use yours.';
  if (d.message.trim().length > 500) e.message = 'Keep it under 500 letters.';
  return e;
}

export const toVisitInput = (d: VisitDraft): VisitInput => {
  const phone = d.phone.replace(/\D/g, '');
  return { date: d.date, from: d.from, to: d.to, ...(phone ? { phone } : {}), message: d.message.trim() || null };
};
