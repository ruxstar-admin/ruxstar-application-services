import type { BusinessModule } from '@/types/business';

/** What an owner can give a team member at one business. Withdrawals, payment details, publishing, deleting and the team stay with the owner. */
export type TeamPermission =
  | 'orders.view'
  | 'orders.move'
  | 'orders.reject'
  | 'orders.refund'
  | 'orders.deliver'
  | 'earnings.view'
  | 'shop.open'
  | 'shop.catalog'
  | 'shop.details'
  | 'coupons.manage'
  | 'posts.create'
  | 'reviews.reply'
  | 'tickets.scan'
  | 'tickets.guests'
  | 'classes.view'
  | 'classes.attendance'
  | 'classes.message'
  | 'classes.materials'
  | 'classes.reschedule'
  | 'turf.bookings'
  | 'turf.block'
  | 'turf.cancel'
  | 'turf.arrivals'
  | 'turf.prices'
  | 'stays.reservations'
  | 'stays.movein'
  | 'stays.beds'
  | 'stays.cancel'
  | 'stays.listing'
  | 'store.orders'
  | 'store.move'
  | 'store.cancel'
  | 'store.returns'
  | 'store.products'
  | 'store.stock'
  | 'salon.bookings'
  | 'salon.block'
  | 'salon.cancel'
  | 'salon.arrivals'
  | 'clinic.bookings'
  | 'clinic.block'
  | 'clinic.cancel'
  | 'clinic.arrivals'
  | 'halls.bookings'
  | 'halls.block'
  | 'halls.cancel'
  | 'halls.visits'
  | 'gym.members'
  | 'gym.checkin'
  | 'gym.cancel'
  | 'grocery.orders'
  | 'grocery.move'
  | 'grocery.cancel'
  | 'grocery.returns'
  | 'grocery.products'
  | 'grocery.stock';

/** One permission as the API describes it. `needs` is given along with it. */
export interface PermissionInfo {
  key: TeamPermission;
  label: string;
  hint: string | null;
  needs: TeamPermission | null;
  /** Works only once the person's identity is verified; scanning tickets doesn't need it. */
  verify: boolean;
}

/** `order` is per order or delivery. */
export type PayPer = 'month' | 'week' | 'day' | 'hour' | 'order';

/** Pay offered with an invite, in paise. Ruxstar only shows it; the shop pays its team outside Ruxstar. */
export interface Pay {
  amount: number;
  per: PayPer;
  note: string | null;
}

/** `waiting`: joined, but nothing works until their identity verification is approved. */
export type MemberStatus = 'invited' | 'waiting' | 'active';

export interface TeamMember {
  id: string;
  person: { id: string; name: string; username: string | null; avatar: string | null };
  status: MemberStatus;
  permissions: TeamPermission[];
  /** Changes only while they're invited. */
  pay: Pay | null;
  invitedAt: string;
  /** While invited. */
  expiresAt: string | null;
  joinedAt: string | null;
}

/** GET /v1/vendor/businesses/:id/team. Invites count towards `max`. */
export interface Team {
  members: TeamMember[];
  permissions: PermissionInfo[];
  max: number;
}

export interface WorkBusiness {
  id: string;
  name: string;
  module: BusinessModule;
  type: string;
  city: string | null;
  photo: string | null;
  status: 'draft' | 'live';
  open: boolean;
}

export interface WorkInvite {
  id: string;
  business: WorkBusiness;
  owner: { name: string };
  permissions: TeamPermission[];
  pay: Pay | null;
  invitedAt: string;
  expiresAt: string;
}

/** `verify`: get verified first. `on_hold`: Ruxstar has the business on hold. */
export type WorkAccess = 'on' | 'verify' | 'on_hold';

export interface WorkPlace {
  id: string;
  business: WorkBusiness;
  owner: { name: string };
  permissions: TeamPermission[];
  /** The pay they accepted. */
  pay: Pay | null;
  joinedAt: string;
  access: WorkAccess;
}

/** `team` is someone who is or was on the team. Customers and the Ruxstar team stay unnamed. */
export type ActivityWho = 'you' | 'team' | 'customer' | 'ruxstar';

/** One thing that happened at a business, for its owner (GET /v1/vendor/businesses/:id/activity). */
export interface ActivityEntry {
  id: string;
  at: string;
  who: { kind: ActivityWho; id: string | null; name: string; username: string | null; avatar: string | null };
  action: string;
  /** What happened, without who: "Accepted order #1042". */
  line: string;
  /** The order it was about, to open it. */
  orderId: string | null;
}

/** GET /v1/employment: your invites and the businesses you work at. */
export interface Work {
  invites: WorkInvite[];
  places: WorkPlace[];
  permissions: PermissionInfo[];
}
