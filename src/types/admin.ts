/** The Ruxstar console, `/v1/ruxstar` (Architecture decisions 41 to 43). */

import type { ApptRuleSettings } from './appointments';
import type { Business, BusinessModule, LocationInput, PayoutMethod } from './business';
import type { CourseCategory, CourseStatus } from './coaching';
import type { CouponPatch, NewCoupon } from './coupon';
import type { GroceryRuleSettings } from './grocery';
import type { GymRuleSettings } from './gym';
import type { HallsRuleSettings } from './halls';
import type { StaysRuleSettings } from './stays';
import type { GigsRuleSettings } from './gigs';
import type { ShopRuleSettings } from './store';
import type { DeliveryOptions, OrderCourier, Parcel, Sending } from './order';
import type { TurfRuleSettings } from './turf';

export type Permission =
  | 'kyc.view'
  | 'kyc.review'
  | 'reports.view'
  | 'reports.act'
  | 'users.view'
  | 'users.manage'
  | 'modules.view'
  | 'modules.manage'
  | 'businesses.view'
  | 'businesses.manage'
  | 'orders.view'
  | 'orders.manage'
  | 'payouts.view'
  | 'payouts.manage'
  | 'coupons.view'
  | 'coupons.manage'
  | 'support.view'
  | 'support.manage'
  | 'audit.view'
  | 'institutions.view'
  | 'institutions.manage'
  | 'approvals.decide';

export interface Access {
  /** Admins have every permission and manage staff. */
  admin: boolean;
  title: string | null;
  permissions: Permission[];
  /** Department heads add and change people in their own team. */
  leads: boolean;
  /** Empty for every module. */
  onlyModules: BusinessModule[];
  /** Lower case. Empty for all of India. */
  onlyCities: string[];
  /** Every permission staff can be given. */
  catalog: { key: Permission; label: string }[];
}

/** A section is null when this person may not see it. */
export interface Overview {
  /** `delivery` is how many of those waiting are delivery partners. */
  kyc: { waiting: number; delivery: number } | null;
  /** `people` and `reviews` count those with open reports. */
  reports: { posts: number; reports: number; people: number; reviews: number } | null;
  users: { total: number; newThisWeek: number; suspended: number } | null;
  businesses: { total: number; live: number; suspended: number } | null;
  modules: { module: ModuleName; live: boolean }[] | null;
  /** Order problems waiting for a decision. */
  orders: { problems: number } | null;
  staff: { active: number } | null;
  /** Help tickets waiting for Ruxstar. Missing on an older API. */
  support?: { open: number; overdue: number; unassigned: number } | null;
}

// Console stats: `GET /v1/ruxstar/stats`. Paise; days and weeks are India time, weeks from Monday.

/** A business module, or `delivery` for Ruxstar partners' trips. */
export type StatsModule = 'pod' | 'events' | 'coaching' | 'turf' | 'stays' | 'shop' | 'grocery' | 'gigs' | 'salon' | 'clinic' | 'halls' | 'gym' | 'delivery';

export interface StatsMoney {
  /** What customers paid through the gateway; coupons Ruxstar pays for are not in it. */
  collectedToday: number;
  collectedThisWeek: number;
  collectedThisMonth: number;
  refundsToday: number;
  refundsThisMonth: number;
  /** Vendors' and partners' shares not yet released. */
  held: number;
}

export interface PayoutTotal {
  count: number;
  /** The payout fee included. */
  amount: number;
}

/** Each part is null without its permission, or when the module has none (print and delivery have no listings). */
export interface StatsModuleBlock {
  module: StatsModule;
  /** `takenDown` is businesses on hold. */
  businesses: { total: number; live: number; drafts: number; takenDown: number } | null;
  listings: { kind: 'event' | 'course' | 'ground' | 'property' | 'product' | 'gig' | 'place' | 'venue' | 'gym'; live: number; takenDown: number } | null;
  /** Paid or free; delivery counts trips. */
  orders: { today: number; thisWeek: number; open: number } | null;
  money: StatsMoney | null;
}

/** With `module`, `people`, `money` and `queues` are null and `modules` holds that one. */
export interface Stats {
  /** When the oldest number was counted; numbers are kept up to a minute. */
  asOf: string;
  module: StatsModule | null;
  people: { total: number; joinedToday: number; joinedThisWeek: number; verified: number; onHold: number } | null;
  modules: StatsModuleBlock[];
  money: (StatsMoney & { payouts: { pending: PayoutTotal; failed: PayoutTotal; paidThisMonth: PayoutTotal } }) | null;
  /** Work waiting for Ruxstar; each null without its permission. */
  queues: {
    kyc: number | null;
    helpTickets: number | null;
    reports: number | null;
    orderProblems: number | null;
    staysObjections: number | null;
    shopReturns: number | null;
    /** Missing from an API older than freelancers. */
    gigDisputes?: number | null;
  } | null;
}

// Verification.

export type ReviewStatus = 'submitted' | 'approved' | 'rejected' | 'locked';
export type CaseStatus = 'not_started' | 'in_progress' | ReviewStatus;
/** `base` is identity; `delivery` is a delivery partner's licence and vehicle. */
export type ReviewTrack = 'base' | 'delivery';

export interface ReviewCase {
  id: string;
  /** A delivery application's number, as the applicant sees it. */
  reference: string | null;
  track: ReviewTrack;
  status: CaseStatus;
  rejections: number;
  user: { id: string; name: string; username: string; phone: string; avatarUrl: string | null; memberSince: string };
  identity: {
    aadhaarName: string | null;
    aadhaarLast4: string | null;
    panMasked: string | null;
    panName: string | null;
    nameMatch: string | null;
    livenessScore: number | null;
    faceMatchScore: number | null;
  };
  /** Delivery cases only. The photo links open without signing in and work for 10 minutes. */
  delivery: {
    licenceNumber: string | null;
    licencePhotoUrl: string | null;
    vehicleType: 'bike' | 'scooter' | null;
    vehicleNumber: string | null;
    vehiclePhotoUrl: string | null;
  } | null;
  submittedAt: string | null;
  review: { decision: 'approved' | 'rejected'; reason: string | null; at: string } | null;
}

// Reported posts.

export type ReportStatus = 'open' | 'closed';
export type ReportReason = 'spam' | 'fake' | 'abuse' | 'undelivered' | 'other';
export type AccountStatus = 'active' | 'locked' | 'deleted';

export interface ReportCase {
  postId: string;
  post: {
    id: string;
    kind: 'personal' | 'business';
    text: string;
    media: { url: string; width: number; height: number }[];
    status: 'live' | 'deleted' | 'removed';
    createdAt: string;
    author: { id: string; name: string; username: string; avatarUrl: string | null; status: AccountStatus } | null;
    removal: { reason: string; at: string } | null;
  } | null;
  status: ReportStatus;
  reports: number;
  /** What reporters were given to quote to support, up to 20. */
  references?: string[];
  reasons: Record<ReportReason, number>;
  firstAt: string;
  lastAt: string;
  outcome: 'kept' | 'removed' | null;
  closedAt: string | null;
}

// Reported people.

export type PersonReportReason = 'spam' | 'fake' | 'abuse' | 'scam' | 'other';

export interface PersonCase {
  userId: string;
  user: { id: string; name: string; username: string; avatarUrl: string | null; status: AccountStatus } | null;
  status: ReportStatus;
  reports: number;
  /** What reporters were given to quote to support, up to 20. */
  references?: string[];
  reasons: Record<PersonReportReason, number>;
  /** What reporters wrote, newest first, up to 5. */
  notes: string[];
  firstAt: string;
  lastAt: string;
  /** `held` when their account was put on hold. */
  outcome: 'dismissed' | 'held' | null;
  closedAt: string | null;
}

// People.

export interface AccountRoles {
  vendor: boolean;
  delivery: boolean;
  ruxstarStaff: boolean;
  admin: boolean;
}

export interface AccountRow {
  id: string;
  name: string;
  username: string;
  phone: string;
  avatarUrl: string | null;
  status: AccountStatus;
  roles: AccountRoles;
  kyc: { base: string };
  createdAt: string;
}

export interface AccountDetail extends AccountRow {
  email: string | null;
  emailVerified: boolean;
  city: string | null;
  bio: string | null;
  card: string | null;
  signInLockedUntil: string | null;
  suspension: { reason: string; at: string; by: { id: string; name: string } | null } | null;
  stats: { posts: number; engagements: number };
  /** Devices signed in now. */
  sessions: number;
  openReports: number;
  staff: { title: string; permissions: Permission[]; status: 'active' | 'revoked' } | null;
}

// Staff.

export interface StaffMember {
  user: { id: string; name: string; username: string; phone: string; avatarUrl: string | null };
  title: string;
  permissions: Permission[];
  /** Null when they report to Ruxstar's admins. */
  manager: { id: string; name: string } | null;
  leads: boolean;
  onlyModules: BusinessModule[];
  onlyCities: string[];
  status: 'active' | 'revoked';
  grantedAt: string;
  updatedAt: string;
}

/** What is left out stays as it is. */
export interface StaffGrant {
  title: string;
  permissions: Permission[];
  managerId?: string | null;
  leads?: boolean;
  onlyModules?: BusinessModule[];
  onlyCities?: string[];
}

/** A sensitive change staff asked for, which a second person approves or rejects. */
export interface Approval {
  id: string;
  kind: 'module' | 'staff' | 'release' | 'coupon' | 'business';
  label: string;
  module: string;
  changes: { field: string; from: unknown; to: unknown }[];
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  askedBy: { id: string; name: string };
  askedAt: string;
  decidedBy: { id: string; name: string } | null;
  decidedAt: string | null;
  note: string | null;
  canDecide: boolean;
}

export type ApprovalChange = { kind: 'module'; target: ModuleName; change: ModulePatch } | { kind: 'staff'; target: string; change: StaffGrant } | { kind: 'release'; target: string }
  | { kind: 'coupon'; target: string; change: NewCoupon | CouponPatch } | { kind: 'business'; target: string; change: BusinessChange };

/** What the team can correct on a business. Prices stay with the vendor. */
export interface BusinessChange {
  phone?: string;
  location?: LocationInput;
  serveAll?: boolean;
  cities?: string[];
}

export type CaseKind = 'kyc' | 'post' | 'person' | 'review' | 'objection';

/** Who is on a case waiting for review, and by when it should be decided. */
export interface CaseWork {
  id: string;
  assignee: { id: string; name: string } | null;
  severity: 'high' | 'normal' | null;
  waitingSince: string | null;
  dueAt: string | null;
  late: boolean;
}

export interface CaseReviewer {
  id: string;
  name: string;
  title: string;
}

// Vendors' businesses.

export type BusinessState = 'draft' | 'live' | 'suspended';

export interface BusinessOwner {
  id: string;
  name: string;
  username: string;
  phone: string;
  avatarUrl: string | null;
  status: AccountStatus;
}

export interface BusinessRow {
  business: Business;
  owner: BusinessOwner | null;
}

export interface BusinessCase extends BusinessRow {
  payoutMethod: PayoutMethod | null;
  suspendedBy: { id: string; name: string } | null;
}

export interface BusinessFilter {
  q?: string;
  module?: BusinessModule;
  state?: BusinessState;
  /** Live businesses only: went live, sold, or sold nothing in the last 30 days. */
  segment?: 'new' | 'active' | 'quiet';
  city?: string;
  /** Added between these days in India, `YYYY-MM-DD`, both included. */
  from?: string;
  to?: string;
}

export interface PeopleFilter {
  verified?: boolean;
  joined?: 'today' | 'week';
  /** Joined between these days in India, `YYYY-MM-DD`, both included. */
  from?: string;
  to?: string;
  city?: string;
  /** The start of a college's name: its confirmed students. */
  college?: string;
  role?: 'customer' | 'vendor' | 'delivery';
  interest?: BusinessModule;
}

export interface TrendsFilter {
  from: string;
  to: string;
  module?: BusinessModule;
  city?: string;
}

/** A total, and one number for each of `days`. */
export interface Trend {
  total: number;
  days: number[];
}

/** Null where this person may not see it. Money is in paise. */
export interface Trends {
  days: string[];
  people: Trend | null;
  businesses: Trend | null;
  orders: Trend | null;
  collected: Trend | null;
  refunded: Trend | null;
  /** Lower case. */
  cities: string[];
}

// What Ruxstar earns on each order. Money is in paise.

export interface EarningsFilter {
  from: string;
  to: string;
  module?: BusinessModule;
}

/** paid - refunded = vendor + rider + courier + deposit + ruxstar. */
export interface EarningsSums {
  paid: number;
  refunded: number;
  vendor: number;
  rider: number;
  courier: number;
  deposit: number;
  ruxstar: number;
  college: number;
  /** Estimated. Null before an admin entered a rate. */
  gatewayFee: number | null;
  contribution: number;
}

export interface EarningsRow extends EarningsSums {
  id: string;
  orderNo: number;
  module: BusinessModule;
  business: { id: string | null; name: string };
  label: string;
  paidAt: string;
  /** A coupon Ruxstar paid for, already taken off `ruxstar`. */
  discount: number;
  /** False while money for it is still on hold. */
  final: boolean;
}

export interface EarningsSummary extends EarningsSums {
  orders: number;
  /** Hundredths of a percent: 236 is 2.36%. */
  rate: { bps: number; from: string } | null;
}

// Modules.

export type ModuleName = 'pod' | 'events' | 'coaching' | 'stays' | 'turf' | 'shop' | 'grocery' | 'gigs' | 'salon' | 'clinic' | 'halls' | 'gym' | 'delivery' | 'ledger';

export interface ModuleSettings {
  module: ModuleName;
  live: boolean;
  signupsOpen: boolean;
  /** Basis points: 1000 is 10%. */
  commissionBps: number;
  /** Paise the customer pays Ruxstar on each order, on top of the price. */
  platformFee: number;
  /** Paise taken from each withdrawal, and the least that can be withdrawn: vendors' on the ledger, Ruxstar partners' on delivery. */
  payouts: { fee: number; minimum: number } | null;
  deliveryEnabled: boolean;
  /** Business modules: publishing needs a verified GSTIN. Null for other modules. */
  gstinRequired: boolean | null;
  /** The delivery module only. */
  delivery: DeliverySettings | null;
  /** The events module only. */
  eventRules: EventRuleSettings | null;
  /** The coaching module only. */
  coachingRules: CoachingRuleSettings | null;
  /** The turf module only. */
  turfRules: TurfRuleSettings | null;
  /** The stays module only. */
  staysRules: StaysRuleSettings | null;
  /** The shop module only. */
  shopRules: ShopRuleSettings | null;
  /** The gigs (freelancers) module only; missing from an older API. */
  gigsRules?: GigsRuleSettings | null;
  /** The salon module only; missing from an older API. */
  salonRules?: ApptRuleSettings | null;
  /** The clinic module only; missing from an older API. */
  clinicRules?: ApptRuleSettings | null;
  /** The function halls module only; missing from an older API. */
  hallsRules?: HallsRuleSettings | null;
  /** The gym module only; missing from an older API. */
  gymRules?: GymRuleSettings | null;
  /** The grocery module only; missing from an older API. */
  groceryRules?: GroceryRuleSettings | null;
  updatedAt: string;
}

/** Rules every institute's courses follow. `maxDemoFee` is paise. */
export interface CoachingRuleSettings {
  /** 1 to 100. Courses can set their own. */
  certificatePercent: number;
  /** 1 to 168. */
  minimumHours: number;
  maxBatchSize: number;
  maxClasses: number;
  maxBatches: number;
  maxDemoFee: number;
  maxDemoSeats: number;
  /** 0 to 120. */
  joinMinutes: number;
}

/** Rules every organiser's events follow. */
export interface EventRuleSettings {
  /** Customers can cancel for a full refund until this many hours before the start (0 to 720). */
  refundHours: number;
  /** How long someone offered seats from the waitlist has to pay (1 to 48). */
  waitlistHours: number;
  /** 1 to 10. */
  maxTicketTypes: number;
  /** Questions an organiser can ask each ticket holder (0 to 10). */
  maxQuestions: number;
}

/** Paise. `riderRate` is what a Ruxstar partner is paid for one trip, out of the shop's share; `shopFeeMax` caps what shops charge. */
export interface DeliverySettings {
  riderRate: { base: number; includedKm: number; perKm: number };
  shopFeeMax: { base: number; perKm: number };
  /** A partner offer nobody accepts is cancelled after this. */
  offerMinutes: number;
  /** Lower-case cities and pincodes Ruxstar delivers in. */
  areas: string[];
  /** Shops on Automatic may be sent couriers; `couriersReady` once the server has a Shiprocket login. */
  couriers?: boolean;
  couriersReady?: boolean;
  /** Couriers that get no new parcels, in one city or pincode or (null) everywhere. */
  pausedCouriers?: { courier: string; area: string | null }[];
}

export type ModulePatch = Partial<Pick<ModuleSettings, 'live' | 'signupsOpen' | 'commissionBps' | 'platformFee' | 'deliveryEnabled'>> &
  Partial<Pick<DeliverySettings, 'riderRate' | 'shopFeeMax' | 'offerMinutes' | 'areas' | 'couriers' | 'pausedCouriers'>> & {
    /** Ledger only, paise. The minimum must be at least ₹1 more than the fee. */
    payoutFee?: number;
    minPayout?: number;
    /** Business modules only. Live businesses without one stay live. */
    gstinRequired?: boolean;
    /** Events only. Send only what changes. */
    eventRules?: Partial<EventRuleSettings>;
    /** Coaching only. Send only what changes. */
    coachingRules?: Partial<CoachingRuleSettings>;
    /** Turf only. Send only what changes. */
    turfRules?: Partial<TurfRuleSettings>;
    /** Stays only. Send only what changes. */
    staysRules?: Partial<StaysRuleSettings>;
    /** Shop only. Send only what changes. */
    shopRules?: Partial<ShopRuleSettings>;
    /** Freelancers only. Send only what changes; `categories` goes whole. */
    gigsRules?: Partial<GigsRuleSettings>;
    /** Salons only. Send only what changes. */
    salonRules?: Partial<ApptRuleSettings>;
    /** Clinics only. Send only what changes. */
    clinicRules?: Partial<ApptRuleSettings>;
    /** Function halls only. Send only what changes. */
    hallsRules?: Partial<HallsRuleSettings>;
    /** Gyms only. Send only what changes. */
    gymRules?: Partial<GymRuleSettings>;
    /** Groceries only. Send only what changes. */
    groceryRules?: Partial<GroceryRuleSettings>;
  };

/** Someone who can use a module while it's switched off. Ruxstar staff and admins always can, so aren't listed. */
export interface ModuleTester {
  user: { id: string; name: string; username: string; phone: string; avatarUrl: string | null };
  addedAt: string;
}

/** Console events list: `q` matches the title or the organiser's name. */
export interface EventFilter {
  q?: string;
  status?: 'draft' | 'live' | 'cancelled' | 'removed';
}

/** Console courses list: `q` matches the title or the institute's name. */
export interface CourseFilter {
  q?: string;
  status?: CourseStatus;
  category?: CourseCategory;
}

// Payouts and held money.

export type PayoutStatus = 'pending' | 'failed' | 'paid';

export interface StaffPayout {
  id: string;
  /** `partner` is a Ruxstar delivery partner's withdrawal; `vendor` is then the partner. */
  payee: 'vendor' | 'partner';
  vendor: { id: string; name: string };
  /** Paise taken from the payee's balance; the bank gets `amount - fee`. */
  amount: number;
  fee: number;
  status: PayoutStatus;
  to: string;
  /** Cashfree's transfer_id. */
  transferId: string;
  utr: string | null;
  /** `text` is what the payee was told. */
  failure: { code: string; text: string } | null;
  /** Times it was sent to Cashfree. */
  attempts: number;
  checkedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

/** A delivered order whose share is still on hold. */
export interface HeldOrder {
  id: string;
  orderNo: number;
  module: ModuleName;
  business: { id: string; name: string } | null;
  vendor: { id: string; name: string };
  /** Paise: the shop's share left after partial refunds. */
  amount: number;
  deliveredAt: string | null;
  releaseAt: string;
  /** A reported problem waits for a decision; it can't be released until then. */
  problemOpen: boolean;
  /**
   * A Ruxstar partner delivered it and their pay (already out of the shop's share) is on hold until `releaseAt`.
   * `held`: the customer said it never arrived, so it waits until that is settled.
   */
  partner: { rider: { id: string; name: string }; amount: number; releaseAt: string; held: boolean } | null;
}

/** A refund, in any module, that hasn't gone through. `failed`: Cashfree turned it down and it waits to be sent again. */
export interface StaffRefund {
  id: string;
  module: BusinessModule;
  order: { id: string; orderNo: number; label: string };
  business: string;
  customer: { id: string; name: string };
  /** Paise. */
  amount: number;
  reason: string | null;
  status: 'failed' | 'pending' | 'done';
  attempts: number;
  lastError: string | null;
  lastTriedAt: string | null;
  at: string;
  expectedBy: string;
  overdue: boolean;
}

export type DeliveryKind = 'print' | 'shop' | 'grocery';

/** One rider's trip for an order. */
export interface StaffTrip {
  id: string;
  /** `team`: the shop's own people. `partner`: a Ruxstar partner. */
  carrier: 'team' | 'partner';
  status: 'offered' | 'accepted' | 'picked_up' | 'delivered' | 'cancelled';
  rider: string | null;
  cancel: { by: 'rider' | 'shop' | 'system' | 'staff'; reason: string; at: string } | null;
  timeline: { status: StaffTrip['status']; at: string }[];
}

/** An order to deliver; its own status and its latest trip's are separate. */
export interface StaffDelivery {
  id: string;
  kind: DeliveryKind;
  orderNo: number;
  item: string;
  orderStatus: string;
  business: { id: string; name: string };
  customer: string;
  to: string;
  trip: StaffTrip | null;
  since: string;
  /** Waiting over an hour to be accepted or sent. */
  late: boolean;
  /** The courier company that has it, when the team booked one. */
  courier: OrderCourier | null;
  /** Automatic delivery, while it is at work. */
  sending?: Sending | null;
  hasParcel?: boolean;
  /** Who on the Ruxstar team is looking after it. */
  handler: { id: string; name: string; at: string } | null;
}

export interface StaffDeliveryDetail extends StaffDelivery {
  /** Newest first. */
  trips: StaffTrip[];
  partnerTriesLeft: number;
  next: string;
  /** The courier couldn't deliver it, and nobody has told it what to do yet. */
  attempt?: { canRetry: boolean } | null;
  /** Once a courier delivered it; `none` while it has shown nothing. */
  proof?: { how: 'photo' | 'code' | 'none'; url: string | null } | null;
  options: DeliveryOptions;
  rating?: { stars: number; text: string | null } | null;
  /** Newest first. */
  claims?: CourierClaim[];
  /** A courier had this parcel. */
  canClaim?: boolean;
}

/** What Ruxstar asked a courier to pay for. A record only. */
export interface CourierClaim {
  id: string;
  kind: 'lost' | 'damaged';
  courier: string;
  reference: string;
  note: string;
  status: 'open' | 'paid' | 'refused';
  at: string;
  by: string;
  /** Paise. */
  amount: number | null;
  closed: { at: string; by: string; note: string } | null;
}

/** One way of delivering, over some days. Paise and minutes. */
export interface ReportLine {
  way: 'shop' | 'team' | 'partner' | 'courier';
  courier: string | null;
  automatic: boolean;
  orders: number;
  delivered: number;
  moving: number;
  other: number;
  failures: number;
  returns: number;
  assignMinutes: number | null;
  deliveryMinutes: number | null;
  cost: number;
  stars: number | null;
  ratings: number;
}
export interface DeliveryReport {
  days: number;
  cities: string[];
  orders: number;
  lines: ReportLine[];
  capped: boolean;
}

export type DeliveryAct = { do: 'claim'; kind: 'lost' | 'damaged'; note: string } | { do: 'claim-close'; claimId: string; result: 'paid' | 'refused'; amount?: number; note: string } | { do: 'courier-attempt'; answer: 'retry' | 'return'; reason: string } | { do: 'automatic'; parcel?: Parcel } | { do: 'courier-book'; courierId: number; charge: number; parcel?: Parcel } | { do: 'courier-cancel'; reason: string } | { do: 'assign'; body: { carrier: 'partner' } | { carrier: 'team'; placeId: string } } | { do: 'stop'; reason: string } | { do: 'ask-shop' } | { do: 'courier'; body: CourierSlip } | { do: 'courier-delivered' } | { do: 'courier-back'; reason: string } | { do: 'handle'; on: boolean };

export type CourierSlip = {
  name: string;
  reference: string;
  trackingUrl: string | null;
};

/** What each courier asks for a parcel now, best first. Paise. */
export interface CourierPrices {
  /** Of the shop's share, what a courier can cost. */
  left: number;
  offers: {
    id: number;
    name: string;
    charge: number;
    returnCharge: number;
    hours: number | null;
    score: number;
    best: boolean;
    cheapest: boolean;
    fastest: boolean;
    /** False when its score is partly a guess. */
    history: boolean;
    affordable: boolean;
  }[];
}
export type CourierOffer = CourierPrices['offers'][number];

/** A parcel Shiprocket charged differently from what the shop paid. Paise. */
export interface CourierCharge {
  id: string;
  kind: DeliveryKind;
  orderId: string;
  orderNo: number;
  business: string;
  courier: string;
  reference: string;
  taken: number;
  charged: number;
  /** Delivered, but the courier has shown no photo or code for it. */
  noProof?: boolean;
  at: string;
}

export interface DeliveryFilter {
  status: 'new' | 'waiting' | 'stopped' | 'moving' | 'delivered';
  kind?: DeliveryKind;
  /** A shop, a city or an order number. */
  q?: string;
}

/** A payment event from Cashfree that belongs to no order. */
export interface UnmatchedPayment {
  id: string;
  gatewayOrderId: string;
  type: string;
  /** Paise. */
  amount: number | null;
  count: number;
  firstAt: string;
  lastAt: string;
}

// Audit log.

export interface AuditEntry {
  id: string;
  at: string;
  actor: { id: string | null; kind: 'user' | 'staff' | 'admin' | 'system'; name: string | null; username: string | null };
  module: string;
  action: string;
  target: { type: string; id: string };
  diff: Record<string, { from?: unknown; to?: unknown }>;
  ip: string | null;
}

export interface AuditFilter {
  module?: string;
  action?: string;
  actor?: string;
  target?: string;
  /** ISO date-time, inclusive. */
  from?: string;
  /** ISO date-time, exclusive. */
  to?: string;
}
