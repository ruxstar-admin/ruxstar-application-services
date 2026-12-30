/**
 * `/v1/salon` and `/v1/clinic`, their `/desk`, the owner's `/v1/vendor/salon` and `/v1/vendor/clinic` routes and the console's.
 * Both modules share these shapes. Amounts are paise; days are India's `YYYY-MM-DD`, clocks India's `HH:MM` on a quarter hour.
 */
import type { AppliedCoupon, CouponCheck } from './coupon';
import type { InvoiceRef } from './invoice';
import type { Rating } from './review';
import type { TeamPermission } from './team';
import type { Arrival, GroundPhoto, Hours, Point, VenueInput } from './turf';

export type ApptModule = 'salon' | 'clinic';

export type ApptAmenity =
  | 'parking'
  | 'wheelchair'
  | 'air_conditioning'
  | 'wifi'
  | 'waiting_area'
  | 'washrooms'
  | 'drinking_water'
  | 'cards_upi'
  | 'pharmacy'
  | 'lab'
  | 'home_visits'
  | 'emergency';

/** Salons: who it serves. Filtering by women or men also finds unisex salons. */
export type Audience = 'women' | 'men' | 'unisex';
export type Gender = 'female' | 'male' | 'other';
export type PlaceStatus = 'draft' | 'live' | 'removed';
/** `paused`: shown but not bookable. */
export type LiveOrPaused = 'live' | 'paused';
export type ApptStatus = 'awaiting_payment' | 'confirmed' | 'cancelled';
export type PlacePhoto = GroundPhoto;

export type TokenStatus = 'waiting' | 'called' | 'done' | 'skipped' | 'cancelled';
/** One person's queue today. Numbers only, never names. */
export interface QueueHead {
  staff: { id: string; name: string; title: string | null };
  /** The token whose turn it is. */
  current: number | null;
  waiting: number;
  /** Roughly how long a new token waits. */
  waitMinutes: number;
  /** Why the queue is on hold. */
  paused: string | null;
}
/** GET /v1/{module}/{id}/queue. */
export interface PlaceQueue {
  place: { id: string; name: string };
  day: string;
  online: boolean;
  queues: (QueueHead & { canTake: boolean; whyNot: string | null })[];
}
export interface MyToken {
  id: string;
  place: { id: string; name: string };
  staff: { id: string; name: string };
  number: number;
  status: TokenStatus;
  current: number | null;
  ahead: number;
  waitMinutes: number;
  paused: string | null;
}
export interface QueueRules {
  online: boolean;
  perDay: number;
  minutes: number;
}
export interface DeskToken {
  id: string;
  number: number;
  name: string;
  phone: string | null;
  online: boolean;
  urgent: boolean;
  status: TokenStatus;
}
/** GET /v1/{module}/desk/places/{id}/queue. */
export interface DeskQueue {
  place: { id: string; name: string };
  day: string;
  rules: QueueRules;
  queues: (QueueHead & { tokens: DeskToken[] })[];
}
export interface WalkInInput {
  staffId: string;
  name: string;
  phone?: string;
  urgent?: boolean;
}
export type TokenAction = 'skip' | 'recall' | 'done' | 'urgent' | 'cancel';

/** GET /v1/{module}/rules. */
export interface ApptRules {
  refundFullHours: number;
  refundHalfHours: number;
  halfPercent: number;
  minFullHours: number;
  maxFullHours: number;
  holdMinutes: number;
  bookAheadDays: number;
  /** The soonest an appointment can start, in minutes from now. */
  leadMinutes: number;
  maxServicesPerBooking: number;
  maxBufferMinutes: number;
  maxPlaces: number;
  maxServices: number;
  maxStaff: number;
  commissionBps: number;
  platformFee: number;
}

/** The console's module settings for salons or clinics: the rules without the money. */
export type ApptRuleSettings = Omit<ApptRules, 'commissionBps' | 'platformFee'>;

/** What services are filed under: a fixed list per module. */
export interface ApptCategory {
  key: string;
  name: string;
}

export interface ServiceView {
  id: string;
  name: string;
  description: string | null;
  category: ApptCategory;
  minutes: number;
  price: number;
  /** Who can do it; empty for everyone. */
  staffIds: string[];
  status: LiveOrPaused;
}

export interface StaffView {
  id: string;
  name: string;
  /** A role, or a doctor's qualifications and speciality. */
  title: string | null;
  about: string | null;
  /** When they work; only the part inside the place's hours can be booked. */
  hours: Hours[];
  /** Customers at the same time. */
  seats?: number;
  status: LiveOrPaused;
}

export interface PlaceCard {
  id: string;
  module: ApptModule;
  name: string;
  business: { id: string; name: string };
  city: string;
  address: string;
  photo: PlacePhoto | null;
  /** Of its bookable services. */
  categories: ApptCategory[];
  amenities: ApptAmenity[];
  audience: Audience | null;
  /** The lowest price of a bookable service. */
  priceFrom: number | null;
  /** Bookable services. */
  services: number;
  /** Bookable stylists or doctors. */
  staff: number;
}

export interface PlaceFilters {
  /** Clinics only: hospitals, or every other kind. Left out: both. */
  kind?: 'clinic' | 'hospital';
  city?: string;
  category?: string;
  audience?: Audience;
  q?: string;
}

export interface PlaceDetail extends PlaceCard {
  description: string | null;
  venue: { address: string; city: string; pincode: string | null; point: Point | null };
  photos: PlacePhoto[];
  hours: Hours[];
  /** Kept free after each appointment. */
  bufferMinutes: number;
  /** Clinics: their registration number. */
  registration: string | null;
  /** Bookable and paused, in the place's order. */
  serviceList: ServiceView[];
  staffList: StaffView[];
  refunds: { fullHours: number; halfHours: number; halfPercent: number };
  refundRule: string;
  /** Customers can change the time once, up to this many hours before. Null: never. */
  changeHours?: 12 | 24 | null;
  changeRule?: string | null;
  platformFee: number;
  status: PlaceStatus;
  canBook: boolean;
  whyNot: string | null;
  rating?: Rating;
}

export interface StaffRef {
  id: string;
  name: string;
  title: string | null;
}

export interface StartTime {
  startAt: string;
  endAt: string;
  start: string;
  end: string;
  free: boolean;
  /** Who is free then; with `staffId`, just them. */
  staffIds: string[];
}

/** GET /v1/{module}/{id}/times. Times before the rules' lead time aren't listed. */
export interface DayTimes {
  date: string;
  /** The services back to back. */
  minutes: number;
  items: number;
  /** False when nobody who does these services works that day. */
  open: boolean;
  bookable: boolean;
  /** Who can do every one of the services. */
  staff: StaffRef[];
  times: StartTime[];
}

/** Clinics only: who the appointment is for. */
export interface PatientInput {
  name: string;
  age: number;
  gender: Gender;
  /** False when booking for someone else, such as a child or parent. */
  forSelf: boolean;
  /** What it's about. Only the clinic sees it. */
  reason?: string | null;
}

export interface ApptBookBody {
  /** In the order they're done. */
  serviceIds: string[];
  /** Null for whoever is free. */
  staffId?: string | null;
  startAt: string;
  note?: string | null;
  /** Needed for clinics, refused by salons. */
  patient?: PatientInput;
  coupon?: string;
  returnTo: string;
}

export interface ApptOffersBody {
  serviceIds: string[];
  code?: string;
}

export type ApptOffers = CouponCheck;

interface Money {
  percent: number;
  amount: number;
}

export interface Patient {
  name: string;
  age: number;
  gender: Gender;
  forSelf: boolean;
  reason: string | null;
}

interface AppointmentFields {
  id: string;
  orderNo: number;
  module: ApptModule;
  status: ApptStatus;
  place: { id: string; name: string; address: string; city: string; point: Point | null; photo: PlacePhoto | null; removed: boolean };
  staff: StaffRef;
  /** The customer let the place pick whoever was free. */
  anyStaff: boolean;
  business: { id: string; name: string };
  services: { id: string; name: string; category: ApptCategory; minutes: number; price: number }[];
  minutes: number;
  startAt: string;
  endAt: string;
  note: string | null;
  patient: Patient | null;
  price: { items: number; discount: number; platformFee: number; total: number };
  coupon: AppliedCoupon | null;
  refundRule: string;
  /** Cancelled: what came back. */
  refund: Money | null;
  cancelledBy: 'customer' | 'place' | 'ruxstar' | null;
  refunds: { amount: number; status: 'pending' | 'done'; reason: string; at: string }[];
  arrival: Arrival;
  reason: string | null;
  /** Unpaid, the time goes back after this. */
  payBy: string | null;
  /** The bank is still confirming the last payment: don't offer to pay again. */
  paymentPending?: boolean;
  /** The customer changed the time; when it was before. */
  movedFrom?: string | null;
  createdAt: string;
}

export interface Appointment extends AppointmentFields {
  /** It hasn't started, or it is unpaid. */
  canCancel: boolean;
  /** What cancelling it now gives back. */
  refundIfCancelled: Money | null;
  /** The customer's one change of time. */
  change?: { allowed: boolean; until: string | null; used: boolean; note: string };
  invoices: InvoiceRef[];
  canReview?: boolean;
  reviewUntil?: string | null;
}

export interface PlacedAppointment {
  booking: Appointment;
  checkoutUrl: string;
}

// The owner's setup.

export interface PlaceInput {
  name: string;
  description?: string | null;
  venue: VenueInput;
  amenities?: ApptAmenity[];
  /** One per open weekday. */
  hours: Hours[];
  bufferMinutes?: number;
  refunds?: { fullHours: number; halfHours: number };
  changeHours?: 12 | 24 | null;
  /** Salons only. */
  audience?: Audience | null;
  /** Clinics only; needed to publish. */
  registration?: string | null;
}

export interface ServiceInput {
  name: string;
  description?: string | null;
  category: string;
  minutes: number;
  price: number;
  /** Empty for everyone. */
  staffIds?: string[];
  status?: LiveOrPaused;
}

export interface StaffInput {
  name: string;
  title?: string | null;
  about?: string | null;
  /** One per working weekday. */
  hours: Hours[];
  /** Customers at the same time, 1 to 20. */
  seats?: number;
  status?: LiveOrPaused;
}

export interface VendorPlace extends PlaceDetail {
  publishedAt: string | null;
  removal: { reason: string; at: string } | null;
  /** What it needs before it can be published. */
  missing: string[];
  /** Paid appointments still to come. */
  upcoming: number;
}

// The desk.

export type ApptPermission = Extract<TeamPermission, `${ApptModule}.${string}`>;

export interface DeskPlace {
  id: string;
  module: ApptModule;
  name: string;
  business: { id: string; name: string };
  status: PlaceStatus;
  /** Bookable stylists or doctors. */
  staff: number;
  owner: boolean;
  /** The owner has every one. */
  permissions: string[];
}

export interface BoardAppointment {
  id: string;
  orderNo: number;
  customerName: string;
  /** Null while unpaid. */
  customerPhone: string | null;
  status: ApptStatus;
  arrival: Arrival;
  services: string[];
  startAt: string;
  endAt: string;
  /** The staff member is free again: the end and the place's gap. */
  heldUntil: string;
  /** Unpaid, the time goes back after this. */
  payBy: string | null;
  /** Which of the person's places it has, from 1. */
  seat?: number;
  patient: { name: string; age: number; gender: Gender } | null;
}

/** Blocked quarter hours run together. */
export interface BoardBlock {
  startAt: string;
  endAt: string;
  note: string | null;
  by: string | null;
}

export interface BoardStaff {
  id: string;
  name: string;
  title: string | null;
  status: LiveOrPaused;
  /** Customers at the same time. */
  seats?: number;
  /** Their hours that day inside the place's; null on their day off. */
  window: { open: string; close: string; startAt: string; endAt: string } | null;
  /** Paid ones, and unpaid ones someone is paying for now. */
  bookings: BoardAppointment[];
  blocks: BoardBlock[];
}

/** GET /v1/{module}/desk/places/:id/board. */
export interface ApptBoard {
  place: { id: string; name: string };
  date: string;
  staff: BoardStaff[];
  totals: { booked: number; arrived: number; noShow: number; blockedMinutes: number };
}

export interface DeskAppointment extends AppointmentFields {
  customer: { name: string; phone: string | null };
  vendorShare: number;
  /** Paid, not cancelled, and not over. */
  canCancel: boolean;
}

// The console.

export interface ConsolePlace extends PlaceCard {
  status: PlaceStatus;
  vendorId: string;
  removal: { reason: string; at: string } | null;
  createdAt: string;
}

export interface ConsolePlaceFilter {
  q?: string;
  status?: PlaceStatus;
}

export interface ConsolePlaceDetail {
  place: VendorPlace;
  bookings: { upcoming: number; total: number; cancelled: number };
}
