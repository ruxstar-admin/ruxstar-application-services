/**
 * `/v1/gym`, its `/desk`, the owner's `/v1/vendor/gym` routes and the console's `/v1/ruxstar/gym`.
 * Amounts are paise; days are India's `YYYY-MM-DD`, clocks India's `HH:MM`.
 */
import type { AppliedCoupon, CouponCheck } from './coupon';
import type { InvoiceRef } from './invoice';
import type { Rating } from './review';
import type { TeamPermission } from './team';
import type { GroundPhoto, Hours, Point, VenueInput } from './turf';

export type GymFacility =
  | 'cardio'
  | 'weights'
  | 'crossfit'
  | 'functional'
  | 'yoga'
  | 'zumba'
  | 'pilates'
  | 'martial_arts'
  | 'swimming_pool'
  | 'steam_sauna'
  | 'personal_training'
  | 'diet_counselling'
  | 'lockers'
  | 'showers'
  | 'air_conditioning'
  | 'parking'
  | 'wifi';

/** Month plans run by the calendar from the start date; a day pass is one day; a trial a few days, once per member and gym. */
export type PlanKind = 'month_1' | 'month_3' | 'month_6' | 'month_12' | 'day_pass' | 'trial';
/** `suspended`: by the Ruxstar team. */
export type GymStatus = 'draft' | 'live' | 'suspended';
export type GymPhoto = GroundPhoto;

/** The console's module settings for gyms. */
export interface GymRuleSettings {
  /** Minutes a membership is held while the customer pays. */
  holdMinutes: number;
  /** A membership can start from today up to this many days ahead. */
  startAheadDays: number;
  /** A freeze starts at least this many days ahead. */
  freezeLeadDays: number;
  /** The most freeze days a plan can give. */
  maxFreezeDays: number;
  /** The longest trial. */
  maxTrialDays: number;
  /** Members are reminded this many days before a month plan ends. */
  reminderDays: number[];
  maxGyms: number;
  maxTrainers: number;
}

/** GET /v1/gym/rules. */
export interface GymRules extends GymRuleSettings {
  commissionBps: number;
  platformFee: number;
}

export interface FacilityView {
  key: GymFacility;
  name: string;
}

export interface PlanView {
  kind: PlanKind;
  /** "3 months", "Day pass", "Trial". */
  label: string;
  price: number;
  /** False: shown to the owner only, not sold. */
  enabled: boolean;
  /** Days a member can freeze it for, all freezes together. */
  freezeDays: number;
  /** A day pass 1, a trial its length, month plans 0 (they run by the calendar). */
  days: number;
  /** Month plans: the price per month. */
  perMonth: number | null;
}

export interface TrainerView {
  id: string;
  name: string;
  speciality: string | null;
  about: string | null;
}

export interface GymCard {
  id: string;
  name: string;
  business: { id: string; name: string };
  city: string;
  address: string;
  photo: GymPhoto | null;
  facilities: FacilityView[];
  womenOnly: boolean;
  /** The lowest price per month of the month plans on sale. */
  monthlyFrom: number | null;
  dayPass: number | null;
  /** On sale; price 0 is free. */
  trial: { price: number; days: number } | null;
  /** With a point searched around. */
  distanceKm: number | null;
}

export interface GymFilters {
  city?: string;
  q?: string;
  womenOnly?: boolean;
  facility?: GymFacility;
  /** Both or neither: gyms near the point, nearest first, in one page. */
  lat?: number;
  lng?: number;
  radiusKm?: number;
}

export interface GymDetail extends GymCard {
  description: string | null;
  venue: { address: string; city: string; pincode: string | null; point: Point | null };
  photos: GymPhoto[];
  /** A weekday left out is closed. */
  hours: Hours[];
  trainers: TrainerView[];
  /** Customers see the plans on sale; the owner sees every plan. */
  plans: PlanView[];
  platformFee: number;
  /** A membership can start from today up to this many days ahead. */
  startAheadDays: number;
  status: GymStatus;
  canJoin: boolean;
  whyNot: string | null;
  rating?: Rating;
}

// Joining.

/** Training every day, on some weekdays, or on one date a month. */
export type Training = 'day' | 'week' | 'month';
export interface TrainerPick {
  trainerId: string;
  every: Training;
  /** week: weekdays, 0 = Sunday. month: one date, 1 to 28. day: empty. */
  days: number[];
  /** HH:MM, while the gym is open. */
  time: string;
}
/** The trainer a member trains with. `when` reads "Mon, Wed at 7:00 am". */
export interface MemberTrainer {
  id: string;
  name: string;
  every: Training;
  days: number[];
  time: string;
  when: string;
  by: 'customer' | 'gym';
}

export interface JoinBody {
  plan: PlanKind;
  startDate: string;
  trainer?: TrainerPick;
  coupon?: string;
  returnTo: string;
}

export interface GymOffersBody {
  plan: PlanKind;
  code?: string;
}

export type GymOffers = CouponCheck;

export type MembershipStatus = 'awaiting_payment' | 'confirmed' | 'cancelled';
/** Where it stands today. */
export type MembershipState = 'awaiting_payment' | 'upcoming' | 'active' | 'frozen' | 'expired' | 'cancelled' | 'refunded';
/** `current`: unpaid, or paid and not over. */
export type MyMembershipsView = 'current' | 'past';

export interface Freeze {
  from: string;
  to: string;
  /** The end moved back this much. */
  days: number;
  /** The member came back before `to`. */
  endedEarly: boolean;
}

export type PaidBy = 'cash' | 'upi' | 'card';

/** Someone who joined and paid at the gym. */
export interface OfflineMemberInput {
  name: string;
  phone: string;
  plan: PlanKind;
  startDate: string;
  paid?: number | null;
  method?: PaidBy | null;
}

interface MembershipFields {
  id: string;
  orderNo: number;
  status: MembershipStatus;
  state: MembershipState;
  gym: { id: string; name: string; address: string; city: string; point: Point | null; photo: GymPhoto | null; suspended: boolean };
  business: { id: string; name: string };
  plan: { kind: PlanKind; label: string; price: number; freezeDays: number; days: number };
  /** Paid at the gym, not on Ruxstar: `price` is 0 and there are no Ruxstar invoices. */
  offline?: { paid: number | null; method: PaidBy | null } | null;
  startDate: string;
  endDate: string;
  startAt: string;
  endAt: string;
  price: { items: number; discount: number; platformFee: number; total: number };
  coupon: AppliedCoupon | null;
  freezes: Freeze[];
  freezeDaysLeft: number;
  /** Days checked in. */
  visits: number;
  lastVisitAt: string | null;
  trainer?: MemberTrainer | null;
  /** Paid and not over, at a gym that lists trainers. */
  canSetTrainer?: boolean;
  /** Cancelled: what came back. */
  refund: { amount: number } | null;
  cancelledBy: 'customer' | 'gym' | 'ruxstar' | null;
  refunds: { amount: number; status: 'pending' | 'done'; reason: string; at: string }[];
  reason: string | null;
  /** Unpaid, it is dropped after this. */
  payBy: string | null;
  /** The bank is still confirming the last payment: don't offer to pay again. */
  paymentPending?: boolean;
  createdAt: string;
}

export interface Membership extends MembershipFields {
  /** Unpaid, or paid and not started yet. */
  canCancel: boolean;
  /** Everything but the platform fee. */
  refundIfCancelled: number | null;
  /** Paid, not over, freeze days left, and nothing frozen yet. */
  canFreeze: boolean;
  invoices: InvoiceRef[];
  canReview?: boolean;
  reviewUntil?: string | null;
}

export interface Joined {
  membership: Membership;
  /** Null for a free trial: it's confirmed at once. */
  checkoutUrl: string | null;
}

export interface FreezeBody {
  from: string;
  days: number;
}

/** GET /v1/gym/orders/:id/pass: a code to show as a QR, good for a minute. */
export interface GymPass {
  code: string;
  expiresAt: string;
  /** Seconds until the app should ask for a new code. */
  refreshIn: number;
  state: MembershipState;
  checkedInToday: boolean;
}

export interface Checkin {
  id: string;
  day: string;
  at: string;
  /** `pass`: the member's code scanned; `desk`: checked in by hand. */
  method: 'pass' | 'desk';
  membershipId: string;
  orderNo: number;
  customerName: string;
  plan: string;
}

// The desk.

export type GymPermission = Extract<TeamPermission, `gym.${string}`>;

export interface DeskGym {
  id: string;
  name: string;
  business: { id: string; name: string };
  status: GymStatus;
  owner: boolean;
  /** The owner has every one. */
  permissions: string[];
}

/** `active` counts frozen ones too; `expiring` ends within 7 days; `all` is paid or cancelled. */
export type MembersView = 'active' | 'expiring' | 'upcoming' | 'expired' | 'all';

export interface DeskMembership extends MembershipFields {
  /** Phone is null while unpaid. */
  customer: { id: string; name: string; phone: string | null };
  vendorShare: number;
  /** Paid and not started yet. */
  canCancel: boolean;
  checkedInToday: boolean;
}

export type CheckinResultKind = 'checked_in' | 'already' | 'invalid' | 'stale' | 'other_gym' | 'not_paid' | 'cancelled' | 'not_started' | 'expired' | 'frozen';

export interface CheckinResult {
  result: CheckinResultKind;
  /** For the desk, in a sentence. */
  message: string;
  member: { membershipId: string; orderNo: number; name: string; plan: string; endDate: string; visits: number } | null;
  /** `checked_in` and `already`: when. */
  checkedInAt: string | null;
}

export interface DeskStats {
  active: number;
  frozenToday: number;
  expiringIn7Days: number;
  upcoming: number;
  checkinsToday: number;
  /** The last 7 days, today included. */
  checkinsThisWeek: number;
  /** Since the 1st, India time. */
  joinedThisMonth: number;
}

// The owner's setup.

export interface PlanInput {
  kind: PlanKind;
  /** At least ₹1; a trial can be 0, free. */
  price: number;
  enabled?: boolean;
  /** Month plans only. */
  freezeDays?: number;
  /** Trials only. */
  days?: number;
}

export interface TrainerInput {
  name: string;
  speciality?: string | null;
  about?: string | null;
}

export interface GymSetupInput {
  name: string;
  description?: string | null;
  /** Leaving out `point` clears it. */
  venue: VenueInput;
  facilities?: GymFacility[];
  /** One entry per open weekday. */
  hours: Hours[];
  womenOnly?: boolean;
  /** The whole list. */
  trainers?: TrainerInput[];
  /** The whole list: a kind left out isn't sold. */
  plans?: PlanInput[];
}

export interface VendorGym extends GymDetail {
  publishedAt: string | null;
  suspension: { reason: string; at: string } | null;
  /** What it needs before it can be published. */
  missing: string[];
  members: { active: number; upcoming: number };
}

// The console.

export interface ConsoleGym extends GymCard {
  status: GymStatus;
  vendorId: string;
  suspension: { reason: string; at: string } | null;
  createdAt: string;
}

export interface ConsoleGymFilter {
  q?: string;
  status?: GymStatus;
}

export interface ConsoleGymDetail {
  gym: VendorGym;
  /** `total` counts paid or free ones, cancelled ones too. */
  memberships: { active: number; upcoming: number; total: number; cancelled: number };
}
