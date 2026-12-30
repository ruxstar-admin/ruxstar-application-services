/**
 * `/v1/halls`, its `/desk`, the owner's `/v1/vendor/halls` routes and the console's `/v1/ruxstar/halls`.
 * Amounts are paise; days are India's `YYYY-MM-DD`, months `YYYY-MM`, clocks India's `HH:MM` on a quarter hour.
 */
import type { AppliedCoupon, CouponCheck } from './coupon';
import type { InvoiceRef } from './invoice';
import type { Rating } from './review';
import type { TeamPermission } from './team';
import type { GroundPhoto, Point, VenueInput } from './turf';

/** `morning` takes the first half of the day, `evening` the second, `full_day` both. */
export type HallSession = 'morning' | 'evening' | 'full_day';

export type HallAmenity =
  | 'parking'
  | 'valet'
  | 'air_conditioning'
  | 'power_backup'
  | 'wheelchair'
  | 'lift'
  | 'stage'
  | 'sound_system'
  | 'dining_hall'
  | 'kitchen'
  | 'bridal_room'
  | 'guest_rooms'
  | 'lawn'
  | 'wifi';

/** `catering` is priced by the plate. */
export type PackageKind = 'hall_only' | 'catering';
export type Food = 'veg' | 'non_veg' | 'both';
export type VenueStatus = 'draft' | 'live' | 'removed';
/** `paused`: shown but not bookable. */
export type HallLiveOrPaused = 'live' | 'paused';
export type HallBookingStatus = 'awaiting_payment' | 'confirmed' | 'cancelled';
export type HallPhoto = GroundPhoto;

/** The console's module settings for function halls. */
export interface HallsRuleSettings {
  /** New venues' default: the share paid online up front, the platform fee on top. */
  advancePercent: number;
  minAdvancePercent: number;
  maxAdvancePercent: number;
  /** New venues' default: the balance is due this many days before the event; sooner events are paid in full. */
  balanceDueDays: number;
  minBalanceDueDays: number;
  maxBalanceDueDays: number;
  refundFullDays: number;
  refundHalfDays: number;
  halfPercent: number;
  minFullDays: number;
  maxFullDays: number;
  holdMinutes: number;
  bookAheadDays: number;
  maxVenues: number;
  maxHalls: number;
  maxPackages: number;
  maxAddOns: number;
}

/** GET /v1/halls/rules. */
export interface HallsRules extends HallsRuleSettings {
  commissionBps: number;
  platformFee: number;
}

export interface SessionView {
  session: HallSession;
  /** Morning, Evening or Full day. */
  name: string;
  start: string;
  end: string;
  price: number;
  /** On Saturdays and Sundays, when it differs. */
  weekendPrice: number | null;
}

export interface HallView {
  id: string;
  name: string;
  description: string | null;
  photos: HallPhoto[];
  seated: number;
  /** Guests standing and moving about; the most a booking can bring. */
  floating: number;
  /** In the order morning, evening, full day. */
  sessions: SessionView[];
  status: HallLiveOrPaused;
}

export type OutsideRule = 'not_allowed' | 'free' | 'royalty';
export type RoyaltyBasis = 'event' | 'session';

/** One service of a package: what the venue offers, and whether customers may bring someone else for it. */
export interface ServiceView {
  id: string;
  name: string;
  description: string | null;
  /** The venue's own price; null when it doesn't offer it. */
  price: number | null;
  outside: OutsideRule;
  royalty: number | null;
  basis: RoyaltyBasis | null;
  status: HallLiveOrPaused;
}

export interface ServiceInput {
  id?: string;
  name: string;
  description?: string | null;
  price?: number | null;
  outside: OutsideRule;
  royalty?: number | null;
  basis?: RoyaltyBasis | null;
  status?: HallLiveOrPaused;
}

export interface ServicePick {
  id: string;
  by: 'venue' | 'outside';
}

/** `outside`: `price` is the royalty to the venue, 0 when free. */
export interface BookedService {
  id: string;
  name: string;
  by: 'venue' | 'outside';
  price: number;
  basis: RoyaltyBasis | null;
}

export interface PackageView {
  services: ServiceView[];
  id: string;
  kind: PackageKind;
  name: string;
  /** Catering only. */
  food: Food | null;
  platePrice: number | null;
  /** The fewest plates charged, whatever the guest count. */
  minPlates: number | null;
  menu: string | null;
  status: HallLiveOrPaused;
}

export interface AddOnView {
  id: string;
  name: string;
  description: string | null;
  /** Once per booking. */
  price: number;
  status: HallLiveOrPaused;
}

export interface VenueCard {
  id: string;
  name: string;
  business: { id: string; name: string };
  city: string;
  address: string;
  photo: HallPhoto | null;
  amenities: HallAmenity[];
  /** The largest floating capacity of a bookable hall. */
  capacity: number;
  /** The lowest session price of a bookable hall. */
  priceFrom: number | null;
  /** Bookable halls. */
  halls: number;
}

export interface VenueFilters {
  city?: string;
  q?: string;
  /** Venues with a hall that takes this many. */
  guests?: number;
  date?: string;
  parking?: boolean;
  ac?: boolean;
  catering?: boolean;
}

/** Added to every booking; null: included in the hall's price. Paise. */
export interface VenueCharges {
  electricity: number | null;
  cleaning: number | null;
}
export type ChargeKind = keyof VenueCharges;

/** The refundable deposit on a booking: due with the last payment, back 48 hours after the event unless Ruxstar agrees there was damage. */
export interface HallDeposit {
  amount: number;
  state: 'due' | 'held' | 'claimed' | 'returned';
  paidAt: string | null;
  returnAt: string | null;
  claim: { amount: number; reason: string; at: string } | null;
  /** What the venue was given of it for damage. */
  kept: number;
  note: string | null;
}

export interface HallTerms {
  /** Paid online when booking, with the platform fee. */
  advancePercent: number;
  /** The rest is paid online this many days before the event. */
  balanceDueDays: number;
  /** The payment terms in a sentence. */
  text: string;
}

export interface HallRefundRule {
  fullDays: number;
  halfDays: number;
  halfPercent: number;
}

export interface VenueDetail extends VenueCard {
  charges?: VenueCharges;
  deposit?: number | null;
  description: string | null;
  venue: { address: string; city: string; pincode: string | null; point: Point | null };
  photos: HallPhoto[];
  /** Bookable and paused, in the venue's order. */
  hallList: HallView[];
  packages: PackageView[];
  addOns: AddOnView[];
  terms: HallTerms;
  refunds: HallRefundRule;
  refundRule: string;
  platformFee: number;
  status: VenueStatus;
  canBook: boolean;
  whyNot: string | null;
  rating?: Rating;
}

export interface CalendarSession {
  session: HallSession;
  start: string;
  end: string;
  price: number;
  /** The weekend price applies. */
  weekend: boolean;
  /** Nobody holds, booked or blocked any half of the day it takes. */
  free: boolean;
}

export interface CalendarDay {
  date: string;
  /** Not past, within how far ahead bookings go, and the hall is taking bookings. */
  bookable: boolean;
  sessions: CalendarSession[];
}

/** GET /v1/halls/halls/:id/calendar. */
export interface HallCalendar {
  hall: { id: string; name: string; floating: number; status: HallLiveOrPaused };
  month: string;
  days: CalendarDay[];
}

export interface HallPick {
  date: string;
  session: HallSession;
  /** Null for the hall alone. */
  packageId?: string | null;
  /** Needed with a catering package; at most the hall's floating capacity. */
  guests?: number | null;
  addOnIds?: string[];
  /** Each service once: the venue's own, or someone the customer brings. */
  services?: ServicePick[];
}

export interface HallBookBody extends HallPick {
  /** For the venue: the occasion, timings, anything to know. */
  note?: string | null;
  coupon?: string;
  returnTo: string;
}

export interface HallOffersBody extends HallPick {
  code?: string;
}

export type HallOffers = CouponCheck;

interface Money {
  percent: number;
  amount: number;
}

export type HallPaymentKind = 'advance' | 'balance' | 'full';

export interface HallPayment {
  kind: HallPaymentKind;
  amount: number;
  /** Every checkout started is listed; paid ones have this. */
  paidAt: string | null;
}

export interface BookedPackage {
  id: string;
  kind: PackageKind;
  name: string;
  food: Food | null;
  platePrice: number | null;
  plates: number;
  menu: string | null;
}

interface HallBookingFields {
  id: string;
  orderNo: number;
  status: HallBookingStatus;
  venue: { id: string; name: string; address: string; city: string; point: Point | null; photo: HallPhoto | null; removed: boolean };
  hall: { id: string; name: string };
  business: { id: string; name: string };
  date: string;
  session: HallSession;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  guests: number | null;
  /** As booked; null for the hall alone. */
  package: BookedPackage | null;
  addOns: { id: string; name: string; price: number }[];
  services: BookedService[];
  charges?: { kind: ChargeKind; price: number }[];
  /** Apart from the price and `payment.paid`; in `payment.due` while it's to be paid. */
  deposit?: HallDeposit | null;
  note: string | null;
  price: { hall: number; catering: number; addOns: number; services: number; items: number; discount: number; platformFee: number; total: number };
  coupon: AppliedCoupon | null;
  payment: {
    advance: number;
    balance: number;
    paid: number;
    due: number;
    /** When the balance must be paid by; null when it's all paid up front. */
    balanceDueAt: string | null;
    /** The balance wasn't paid by then: the venue may cancel. */
    overdue: boolean;
  };
  payments: HallPayment[];
  refundRule: string;
  /** Cancelled: what came back, as a share of what was paid. */
  refund: Money | null;
  cancelledBy: 'customer' | 'venue' | 'ruxstar' | null;
  /** The venue cancelled it because the balance wasn't paid. */
  unpaidBalance: boolean;
  refunds: { amount: number; status: 'pending' | 'done'; reason: string; at: string }[];
  reason: string | null;
  /** Unpaid, the hall goes back after this. */
  payBy: string | null;
  /** The bank is still confirming the last payment: don't offer to pay again. */
  paymentPending?: boolean;
  createdAt: string;
}

export interface HallBooking extends HallBookingFields {
  /** It hasn't started, or it is unpaid. */
  canCancel: boolean;
  /** Paid in advance, the balance not yet paid, and the event still to come. */
  canPayBalance: boolean;
  /** What cancelling it now gives back. */
  refundIfCancelled: Money | null;
  invoices: InvoiceRef[];
  canReview?: boolean;
  reviewUntil?: string | null;
}

export interface PlacedHallBooking {
  booking: HallBooking;
  checkoutUrl: string;
}

// Site visits.

export type VisitStatus = 'requested' | 'accepted' | 'declined' | 'cancelled';
export type VisitsView = 'open' | 'all';
/** A customer's own: `current` is asked for or accepted, from today on; `past` is the rest. */
export type MyVisitsView = 'current' | 'past';

export interface HallVisit {
  id: string;
  venue: { id: string; name: string };
  customer: { name: string; phone: string };
  message: string | null;
  /** What the customer asked for. */
  asked: { date: string; from: string; to: string };
  /** Accepted, the time agreed. */
  date: string;
  from: string;
  to: string;
  status: VisitStatus;
  /** The venue's note when it accepted or declined. */
  note: string | null;
  canCancel: boolean;
  decidedAt: string | null;
  createdAt: string;
}

export interface VisitInput {
  date: string;
  from: string;
  to: string;
  /** Shown to the venue; the account's number when left out. */
  phone?: string;
  message?: string | null;
}

export interface AcceptVisitInput {
  date?: string;
  from?: string;
  to?: string;
  note?: string;
}

// The owner's setup.

export interface VenueSetupInput {
  name: string;
  description?: string | null;
  venue: VenueInput;
  amenities?: HallAmenity[];
  advancePercent?: number;
  balanceDueDays?: number;
  refunds?: { fullDays: number; halfDays: number };
  charges?: VenueCharges;
  deposit?: number | null;
}

export interface SessionInput {
  session: HallSession;
  start: string;
  /** 24:00 is midnight at the end of the day. */
  end: string;
  price: number;
  weekendPrice?: number | null;
}

export interface HallInput {
  name: string;
  description?: string | null;
  seated: number;
  /** At least `seated`. */
  floating: number;
  /** Each session once. */
  sessions: SessionInput[];
  status?: HallLiveOrPaused;
}

export interface PackageInput {
  kind: PackageKind;
  name: string;
  food?: Food | null;
  platePrice?: number | null;
  minPlates?: number | null;
  menu?: string | null;
  status?: HallLiveOrPaused;
  /** The full list; leaving it out keeps them. */
  services?: ServiceInput[];
}

export interface AddOnInput {
  name: string;
  description?: string | null;
  price: number;
  status?: HallLiveOrPaused;
}

export interface VendorVenue extends VenueDetail {
  publishedAt: string | null;
  removal: { reason: string; at: string } | null;
  /** What it needs before it can be published. */
  missing: string[];
  /** Paid bookings still to come. */
  upcoming: number;
}

// The desk.

export type HallsPermission = Extract<TeamPermission, `halls.${string}`>;

export interface DeskVenue {
  id: string;
  name: string;
  business: { id: string; name: string };
  status: VenueStatus;
  halls: number;
  owner: boolean;
  /** The owner has every one. */
  permissions: string[];
}

export type HalfState = 'free' | 'held' | 'booked' | 'blocked';

export interface HalfView {
  state: HalfState;
  /** What takes it: a full day takes both halves. */
  session: HallSession | null;
  booking: { id: string; orderNo: number; customerName: string; guests: number | null; status: HallBookingStatus; due: number; overdue: boolean } | null;
  /** Blocked: why. */
  note: string | null;
  /** Blocked: who. */
  by: string | null;
}

export interface DeskHallMonth {
  id: string;
  name: string;
  status: HallLiveOrPaused;
  sessions: SessionView[];
  days: { date: string; am: HalfView; pm: HalfView }[];
}

/** GET /v1/halls/desk/venues/:id/calendar. */
export interface DeskCalendar {
  venue: { id: string; name: string };
  month: string;
  halls: DeskHallMonth[];
  /** Paid bookings this month, and blocked halves. */
  totals: { booked: number; blocked: number };
}

export interface DeskHallBooking extends HallBookingFields {
  /** Phone is null until the advance is paid. */
  customer: { name: string; phone: string | null };
  vendorShare: number;
  /** Paid, not cancelled, and not over. */
  canCancel: boolean;
  /** The balance is overdue: cancelling refunds what the customer would get cancelling today. */
  canCancelUnpaid: boolean;
  /** The event is over and the deposit hasn't gone back: damage can be reported. */
  canClaimDeposit?: boolean;
}

// The console.

/** A deposit a venue asked to keep part of. */
export interface ConsoleDeposit {
  id: string;
  orderNo: number;
  venue: { id: string; name: string };
  hall: string;
  business: { id: string; name: string };
  customer: { id: string; name: string };
  endAt: string;
  deposit: HallDeposit;
}
/** open: waiting for a decision. */
export type DepositsView = 'open' | 'decided';

export interface ConsoleVenue extends VenueCard {
  status: VenueStatus;
  vendorId: string;
  removal: { reason: string; at: string } | null;
  createdAt: string;
}

export interface ConsoleVenueFilter {
  q?: string;
  status?: VenueStatus;
}

export interface ConsoleVenueDetail {
  venue: VendorVenue;
  bookings: { upcoming: number; total: number; cancelled: number };
}
