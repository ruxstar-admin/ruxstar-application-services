import { paiseOf } from '@/features/events/lib/events';
import { hoursProblem, toHours, weekHoursOf, type DayHours } from '@/features/turf/lib/forms';
import type {
  ApptAmenity,
  ApptModule,
  ApptRules,
  Audience,
  Gender,
  PatientInput,
  PlaceInput,
  ServiceInput,
  ServiceView,
  StaffInput,
  StaffView,
  VendorPlace,
} from '@/types/appointments';
import type { Hours } from '@/types/turf';
import { durationText, type Words } from './appointments';

/** ₹1,00,000 for one service, in paise. */
const MAX_PRICE = 1_00_000_00;
const PINCODE = /^[1-9][0-9]{5}$/;
const STEP_MINUTES = 15;
const MAX_MINUTES = 480;
const DEFAULT_HOURS = { from: '10:00', to: '20:00' };

const rupees = (paise: number) => String(paise / 100);
const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h! * 60 + m!;
};

/** How long a service takes: 15 minutes to 8 hours, in quarter hours. */
export const LENGTHS = Array.from({ length: MAX_MINUTES / STEP_MINUTES }, (_, i) => {
  const minutes = (i + 1) * STEP_MINUTES;
  return { key: String(minutes), label: durationText(minutes) };
});

/** The gap a place can keep after each appointment, up to the rules' limit. */
export const buffersUpTo = (max: number) =>
  Array.from({ length: Math.floor(max / STEP_MINUTES) + 1 }, (_, i) => {
    const minutes = i * STEP_MINUTES;
    return { key: String(minutes), label: minutes ? durationText(minutes) : 'None' };
  });

// The place.

export interface PlaceDraft {
  name: string;
  description: string;
  address: string;
  city: string;
  pincode: string;
  amenities: ApptAmenity[];
  /** By weekday, 0 = Sunday. */
  hours: DayHours[];
  bufferMinutes: number;
  fullHours: number;
  halfHours: number;
  /** Customers can change the time once, up to this many hours before. Null: never. */
  changeHours: 12 | 24 | null;
  /** Salons only. */
  audience: Audience | null;
  /** Clinics only. */
  registration: string;
}

export const emptyPlace = (rules: Pick<ApptRules, 'refundFullHours' | 'refundHalfHours'>): PlaceDraft => ({
  name: '',
  description: '',
  address: '',
  city: '',
  pincode: '',
  amenities: [],
  hours: Array.from({ length: 7 }, () => ({ open: true, ...DEFAULT_HOURS })),
  bufferMinutes: 0,
  fullHours: rules.refundFullHours,
  halfHours: rules.refundHalfHours,
  changeHours: null,
  audience: null,
  registration: '',
});

export const placeDraftOf = (p: VendorPlace): PlaceDraft => ({
  name: p.name,
  description: p.description ?? '',
  address: p.venue.address,
  city: p.venue.city,
  pincode: p.venue.pincode ?? '',
  amenities: [...p.amenities],
  hours: weekHoursOf(p.hours, DEFAULT_HOURS),
  bufferMinutes: p.bufferMinutes,
  fullHours: p.refunds.fullHours,
  halfHours: p.refunds.halfHours,
  changeHours: p.changeHours ?? null,
  audience: p.audience,
  registration: p.registration ?? '',
});

export type PlaceErrors = Partial<Record<'name' | 'address' | 'city' | 'pincode' | 'hours' | 'refunds' | 'registration', string>>;

export function placeErrors(d: PlaceDraft, rules: Pick<ApptRules, 'minFullHours' | 'maxFullHours'>, module: ApptModule, words: Words): PlaceErrors {
  const e: PlaceErrors = {};
  const name = d.name.trim();
  const registration = d.registration.trim();
  if (name.length < 2 || name.length > 80) e.name = `Give the ${words.place} a name of 2 to 80 letters.`;
  if (d.address.trim().length < 5) e.address = `Add the address ${words.customer}s should come to.`;
  if (d.city.trim().length < 2) e.city = 'Add the city.';
  if (d.pincode.trim() && !PINCODE.test(d.pincode.trim())) e.pincode = 'A pincode is 6 digits.';
  const hours = hoursProblem(d.hours);
  if (hours) e.hours = hours;
  if (d.fullHours < rules.minFullHours || d.fullHours > rules.maxFullHours) e.refunds = `The full refund can be from ${rules.minFullHours} to ${rules.maxFullHours} hours before.`;
  else if (d.halfHours > d.fullHours) e.refunds = 'The part refund has to be closer to the appointment than the full one.';
  if (module === 'clinic' && registration && (registration.length < 3 || registration.length > 60)) e.registration = 'A registration number is 3 to 60 letters and numbers.';
  return e;
}

export const toPlaceInput = (d: PlaceDraft, module: ApptModule): PlaceInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  venue: { address: d.address.trim(), city: d.city.trim(), pincode: d.pincode.trim() || null },
  amenities: d.amenities,
  hours: toHours(d.hours),
  bufferMinutes: d.bufferMinutes,
  refunds: { fullHours: d.fullHours, halfHours: d.halfHours },
  changeHours: d.changeHours,
  ...(module === 'salon' ? { audience: d.audience } : { registration: d.registration.trim() || null }),
});

// A stylist or doctor.

export interface StaffDraft {
  name: string;
  title: string;
  about: string;
  /** By weekday, 0 = Sunday. */
  hours: DayHours[];
  /** Customers at the same time. */
  seats: number;
  paused: boolean;
}

/** A new stylist or doctor works the place's hours until the owner changes them. */
export const emptyStaff = (placeHours: readonly Hours[]): StaffDraft => ({ name: '', title: '', about: '', hours: weekHoursOf(placeHours, DEFAULT_HOURS), seats: 1, paused: false });

export const staffDraftOf = (s: StaffView): StaffDraft => ({
  name: s.name,
  title: s.title ?? '',
  about: s.about ?? '',
  hours: weekHoursOf(s.hours, DEFAULT_HOURS),
  seats: s.seats ?? 1,
  paused: s.status === 'paused',
});

export type StaffErrors = Partial<Record<'name' | 'hours', string>>;

export function staffErrors(d: StaffDraft, words: Words): StaffErrors {
  const e: StaffErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 60) e.name = `Give the ${words.staff} a name of 2 to 60 letters.`;
  const working = d.hours.filter((h) => h.open);
  if (!working.length) e.hours = 'Add at least one working day.';
  else if (working.some((h) => minutesOf(h.to) <= minutesOf(h.from))) e.hours = 'Each day has to end after it starts.';
  return e;
}

export const toStaffInput = (d: StaffDraft): StaffInput => ({
  name: d.name.trim(),
  title: d.title.trim() || null,
  about: d.about.trim() || null,
  hours: toHours(d.hours),
  seats: d.seats,
  status: d.paused ? 'paused' : 'live',
});

// A service or consultation.

export interface ServiceDraft {
  name: string;
  description: string;
  category: string;
  minutes: number;
  price: string;
  /** Empty for everyone. */
  staffIds: string[];
  paused: boolean;
}

export const emptyService = (): ServiceDraft => ({ name: '', description: '', category: '', minutes: 30, price: '', staffIds: [], paused: false });

export const serviceDraftOf = (s: ServiceView): ServiceDraft => ({
  name: s.name,
  description: s.description ?? '',
  category: s.category.key,
  minutes: s.minutes,
  price: rupees(s.price),
  staffIds: [...s.staffIds],
  paused: s.status === 'paused',
});

export type ServiceErrors = Partial<Record<'name' | 'category' | 'price', string>>;

export function serviceErrors(d: ServiceDraft, words: Words): ServiceErrors {
  const e: ServiceErrors = {};
  const name = d.name.trim();
  const price = paiseOf(d.price);
  if (name.length < 2 || name.length > 80) e.name = `Give the ${words.service} a name of 2 to 80 letters.`;
  if (!d.category) e.category = 'Pick what it comes under.';
  if (price === null || price < 100 || price > MAX_PRICE) e.price = 'Enter the price, from ₹1 to ₹1,00,000.';
  return e;
}

export const toServiceInput = (d: ServiceDraft): ServiceInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  category: d.category,
  minutes: d.minutes,
  price: paiseOf(d.price) ?? 0,
  staffIds: d.staffIds,
  status: d.paused ? 'paused' : 'live',
});

// Who a clinic appointment is for.

export interface PatientDraft {
  forSelf: boolean;
  name: string;
  age: string;
  gender: Gender | null;
  reason: string;
}

export const emptyPatient = (name = ''): PatientDraft => ({ forSelf: true, name, age: '', gender: null, reason: '' });

export type PatientErrors = Partial<Record<'name' | 'age' | 'gender', string>>;

export function patientErrors(d: PatientDraft): PatientErrors {
  const e: PatientErrors = {};
  const name = d.name.trim();
  const age = d.age.trim();
  if (name.length < 2 || name.length > 80) e.name = 'Add the patient’s name.';
  if (!/^\d{1,3}$/.test(age) || Number(age) > 120) e.age = 'Enter an age from 0 to 120.';
  if (!d.gender) e.gender = 'Pick one.';
  return e;
}

export const toPatient = (d: PatientDraft): PatientInput => ({
  name: d.name.trim(),
  age: Number(d.age.trim()),
  gender: d.gender ?? 'other',
  forSelf: d.forSelf,
  reason: d.reason.trim() || null,
});
