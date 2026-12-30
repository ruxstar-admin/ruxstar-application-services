import type { Ionicons } from '@expo/vector-icons';
import { money } from '@/features/vendor/lib/pod';
import { addDays } from '@/lib/dates';
import type {
  CheckinResultKind,
  DeskGym,
  DeskMembership,
  Freeze,
  GymCard,
  GymFacility,
  GymPermission,
  GymStatus,
  Membership,
  MembershipState,
  MembersView,
  PlanKind,
  PlanView,
} from '@/types/gym';

type Icon = keyof typeof Ionicons.glyphMap;
type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const FACILITY: Record<GymFacility, { label: string; icon: Icon }> = {
  cardio: { label: 'Cardio', icon: 'heart-outline' },
  weights: { label: 'Weights', icon: 'barbell-outline' },
  crossfit: { label: 'CrossFit', icon: 'flash-outline' },
  functional: { label: 'Functional training', icon: 'body-outline' },
  yoga: { label: 'Yoga', icon: 'leaf-outline' },
  zumba: { label: 'Zumba', icon: 'musical-notes-outline' },
  pilates: { label: 'Pilates', icon: 'accessibility-outline' },
  martial_arts: { label: 'Martial arts', icon: 'hand-left-outline' },
  swimming_pool: { label: 'Swimming pool', icon: 'water-outline' },
  steam_sauna: { label: 'Steam & sauna', icon: 'cloud-outline' },
  personal_training: { label: 'Personal training', icon: 'person-outline' },
  diet_counselling: { label: 'Diet counselling', icon: 'nutrition-outline' },
  lockers: { label: 'Lockers', icon: 'lock-closed-outline' },
  showers: { label: 'Showers', icon: 'rainy-outline' },
  air_conditioning: { label: 'Air conditioning', icon: 'snow-outline' },
  parking: { label: 'Parking', icon: 'car-outline' },
  wifi: { label: 'Wi-Fi', icon: 'wifi-outline' },
};
export const FACILITIES = Object.keys(FACILITY) as GymFacility[];

/** In the order the API lists them. */
export const PLAN_KINDS: readonly PlanKind[] = ['month_1', 'month_3', 'month_6', 'month_12', 'day_pass', 'trial'];
export const PLAN_LABEL: Record<PlanKind, string> = {
  month_1: '1 month',
  month_3: '3 months',
  month_6: '6 months',
  month_12: '12 months',
  day_pass: 'Day pass',
  trial: 'Trial',
};
const PLAN_MONTHS: Partial<Record<PlanKind, number>> = { month_1: 1, month_3: 3, month_6: 6, month_12: 12 };
export const monthsOf = (kind: PlanKind) => PLAN_MONTHS[kind] ?? 0;
export const isMonthly = (kind: PlanKind) => monthsOf(kind) > 0;

export const GYM_STATUS: Record<GymStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'warning' },
  live: { label: 'Live', tone: 'success' },
  suspended: { label: 'Suspended', tone: 'error' },
};

export const MEMBERSHIP_STATE: Record<MembershipState, { label: string; tone: Tone }> = {
  awaiting_payment: { label: 'Not paid yet', tone: 'warning' },
  upcoming: { label: 'Starts soon', tone: 'accent' },
  active: { label: 'Active', tone: 'success' },
  frozen: { label: 'Frozen', tone: 'neutral' },
  expired: { label: 'Ended', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'error' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};

export const MEMBERS_VIEWS: readonly { key: MembersView; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'expiring', label: 'Ending soon' },
  { key: 'upcoming', label: 'Starting' },
  { key: 'expired', label: 'Ended' },
  { key: 'all', label: 'All' },
];

/** How the desk shows a scan: green lets them in, amber asks for something, red turns them away. */
export const CHECKIN_RESULT: Record<CheckinResultKind, { title: string; tone: 'success' | 'warning' | 'error'; icon: Icon }> = {
  checked_in: { title: 'Checked in', tone: 'success', icon: 'checkmark-circle' },
  already: { title: 'In already today', tone: 'success', icon: 'checkmark-done-circle' },
  invalid: { title: 'Not a gym pass', tone: 'error', icon: 'close-circle' },
  stale: { title: 'Code ran out', tone: 'warning', icon: 'time' },
  other_gym: { title: 'Pass for another gym', tone: 'error', icon: 'close-circle' },
  not_paid: { title: 'Not paid', tone: 'error', icon: 'close-circle' },
  cancelled: { title: 'Cancelled', tone: 'error', icon: 'close-circle' },
  not_started: { title: 'Not started yet', tone: 'warning', icon: 'calendar' },
  expired: { title: 'Membership ended', tone: 'error', icon: 'close-circle' },
  frozen: { title: 'Frozen', tone: 'warning', icon: 'snow' },
};
export const letsIn = (result: CheckinResultKind) => result === 'checked_in' || result === 'already';

/** The desk's sound and colour for a scan result. */
export const SCAN_TONE = { success: 'green', warning: 'amber', error: 'red' } as const;

/** The owner can do everything at the desk; a team member what they were given. */
export const gymCan = (gym: Pick<DeskGym, 'owner' | 'permissions'> | null | undefined, permission: GymPermission) =>
  !!gym && (gym.owner || gym.permissions.includes(permission));

/** Whether the desk can check a member in by hand today. */
export const canCheckInByHand = (m: Pick<DeskMembership, 'state' | 'checkedInToday'>) => m.state === 'active' && !m.checkedInToday;

// Days, in India.

const utcOf = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Whole days from one `YYYY-MM-DD` to another; negative when `to` is earlier. */
export const daysBetween = (from: string, to: string) => Math.round((utcOf(to) - utcOf(from)) / DAY_MS);

/** The same day `n` months on; a day the month doesn't have becomes its last. */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const total = m - 1 + n;
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** The last day a plan bought for `start` covers: a calendar month less a day, the day itself, or the trial's days. */
export function endDateOf(plan: Pick<PlanView, 'kind' | 'days'>, start: string): string {
  const months = monthsOf(plan.kind);
  return months ? addDays(addMonths(start, months), -1) : addDays(start, Math.max(1, plan.days) - 1);
}

/** "12 Jan 2027". */
export function dateText(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "12 Jan – 11 Apr 2027", "28 Dec 2026 – 27 Jan 2027", or one day. */
export function dayRangeText(from: string, to: string): string {
  if (from === to) return dateText(from);
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number];
  return fy === Number(to.slice(0, 4)) ? `${fd} ${MONTHS[fm - 1]} – ${dateText(to)}` : `${dateText(from)} – ${dateText(to)}`;
}

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

/** "1 month", "Day pass", "7-day trial". */
export const planName = (plan: Pick<PlanView, 'kind' | 'days'>) => (plan.kind === 'trial' ? `${plan.days}-day trial` : PLAN_LABEL[plan.kind]);

/** "₹4,500 · ₹1,500 a month", "₹200 for the day", "Free for 3 days". */
export function planPriceText(plan: Pick<PlanView, 'kind' | 'price' | 'days' | 'perMonth'>): string {
  if (plan.kind === 'trial') return plan.price === 0 ? `Free for ${days(plan.days)}` : `${money(plan.price)} for ${days(plan.days)}`;
  if (plan.kind === 'day_pass') return `${money(plan.price)} for the day`;
  return plan.perMonth !== null && monthsOf(plan.kind) > 1 ? `${money(plan.price)} · ${money(plan.perMonth)} a month` : money(plan.price);
}

/** What a card leads with: the cheapest month, else a day pass, else the trial. */
export function priceFromText(card: Pick<GymCard, 'monthlyFrom' | 'dayPass' | 'trial'>): string {
  if (card.monthlyFrom !== null) return `From ${money(card.monthlyFrom)} a month`;
  if (card.dayPass !== null) return `Day pass ${money(card.dayPass)}`;
  if (card.trial) return card.trial.price === 0 ? 'Free trial' : `Trial ${money(card.trial.price)}`;
  return 'No plans on sale';
}

/** "800 m away", "2.4 km away". */
/** "Paid ₹1,500 in cash at the gym", for members added by the desk. */
export function offlineText(o: NonNullable<Membership['offline']>): string {
  const how = o.method === 'cash' ? ' in cash' : o.method === 'upi' ? ' by UPI' : o.method === 'card' ? ' by card' : '';
  return o.paid ? `Paid ${money(o.paid)}${how} at the gym` : `Paid${how} at the gym`;
}

export const distanceText = (km: number) => (km < 1 ? `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m away` : `${km.toFixed(1)} km away`);

export interface GymQuote {
  items: number;
  discount: number;
  platformFee: number;
  total: number;
}

/** What joining costs, as the API prices it: a free trial carries no platform fee. */
export function gymQuote(price: number, platformFee: number, discount = 0): GymQuote {
  const fee = price > 0 ? platformFee : 0;
  const off = Math.min(discount, price);
  return { items: price, discount: off, platformFee: fee, total: price - off + fee };
}

/** The days a membership can start on: today up to `aheadDays` on, plus the day after one here ends (a renewal). */
export function startWindow(today: string, aheadDays: number, renewFrom?: string | null): { first: string; last: string; extra: string | null } {
  const last = addDays(today, aheadDays);
  return { first: today, last, extra: renewFrom && renewFrom > last ? renewFrom : null };
}

export const canStartOn = (day: string, window: ReturnType<typeof startWindow>) => (day >= window.first && day <= window.last) || day === window.extra;

/** The day a renewal starts: the day after it ends, or today if it ended already. */
export const renewFrom = (m: Pick<Membership, 'endDate'>, today: string) => (m.endDate >= today ? addDays(m.endDate, 1) : today);

/** Whether a membership is one to renew: paid, and running, frozen or ended. */
export const canRenew = (m: Pick<Membership, 'status' | 'state' | 'gym'>) =>
  m.status === 'confirmed' && (m.state === 'active' || m.state === 'frozen' || m.state === 'expired') && !m.gym.suspended;

/** The freeze running today or still to come, if any. */
export const openFreeze = (freezes: readonly Freeze[], today: string) => freezes.find((f) => f.days > 0 && f.to >= today) ?? null;

/** The days a freeze can start on, at least the lead days ahead and not before the start; null when it can't be frozen. */
export function freezeWindow(m: Pick<Membership, 'canFreeze' | 'startDate' | 'endDate' | 'freezeDaysLeft'>, today: string, leadDays: number): { first: string; last: string; maxDays: number } | null {
  if (!m.canFreeze || m.freezeDaysLeft <= 0) return null;
  const lead = addDays(today, leadDays);
  const first = lead > m.startDate ? lead : m.startDate;
  return first > m.endDate ? null : { first, last: m.endDate, maxDays: m.freezeDaysLeft };
}

/** A freeze of `n` days from `from`: its last day and the membership's new end. */
export const freezePreview = (from: string, n: number, endDate: string) => ({ to: addDays(from, n - 1), endDate: addDays(endDate, n) });

/** The headline under a membership: days left, when it starts, or how it ended. */
export function daysLeftText(m: Pick<Membership, 'state' | 'startDate' | 'endDate' | 'freezes'>, today: string): string {
  switch (m.state) {
    case 'upcoming': {
      const n = daysBetween(today, m.startDate);
      return n === 1 ? 'Starts tomorrow' : `Starts in ${days(n)}`;
    }
    case 'active': {
      const n = daysBetween(today, m.endDate) + 1;
      return n === 1 ? 'Last day today' : `${days(n)} left`;
    }
    case 'frozen': {
      const freeze = openFreeze(m.freezes, today);
      return freeze ? `Frozen until ${dateText(freeze.to)}` : 'Frozen';
    }
    case 'expired':
      return `Ended ${dateText(m.endDate)}`;
    case 'awaiting_payment':
      return 'Waiting for payment';
    default:
      return MEMBERSHIP_STATE[m.state].label;
  }
}

/** How much of the membership has run, 0 to 1, for a progress bar. */
export function progressOf(m: Pick<Membership, 'startDate' | 'endDate'>, today: string): number {
  const total = daysBetween(m.startDate, m.endDate) + 1;
  const done = daysBetween(m.startDate, today) + 1;
  return Math.min(1, Math.max(0, done / total));
}

/** Who cancelled it, for the customer or the gym's desk. */
export function cancelledText(m: Pick<Membership, 'status' | 'cancelledBy'>, viewer: 'customer' | 'desk'): string | null {
  if (m.status !== 'cancelled') return null;
  if (m.cancelledBy === 'customer') return viewer === 'customer' ? 'You cancelled' : 'The member cancelled';
  if (m.cancelledBy === 'gym') return viewer === 'customer' ? 'The gym cancelled' : 'You cancelled';
  if (m.cancelledBy === 'ruxstar') return 'Ruxstar cancelled';
  return 'Not paid in time';
}

/** The sentence above the customer's Cancel. */
export function cancelRefundText(m: Pick<Membership, 'status' | 'refundIfCancelled' | 'price'>): string {
  if (m.status === 'awaiting_payment') return 'Nothing has been paid yet.';
  const back = m.refundIfCancelled ?? 0;
  if (back <= 0) return 'Nothing comes back: it was free.';
  return m.price.platformFee > 0 ? `${money(back)} comes back to you. The platform fee of ${money(m.price.platformFee)} isn’t refunded.` : `${money(back)} comes back to you.`;
}

/** How long to show a pass before asking for a new one, in ms: by `refreshIn`, and always a few seconds before it runs out. */
export function passRefreshMs(pass: { expiresAt: string; refreshIn: number }, now: number = Date.now()): number {
  const byExpiry = Date.parse(pass.expiresAt) - now - 5_000;
  return Math.max(1_000, Math.min(pass.refreshIn * 1000, byExpiry));
}

/** Seconds a pass has left, never below 0. */
export const passSecondsLeft = (expiresAt: string, now: number = Date.now()) => Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000));
