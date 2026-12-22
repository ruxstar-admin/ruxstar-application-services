import { money } from '@/features/vendor/lib/pod';
import type { Business, BusinessModule } from '@/types/business';
import type { AppliedCoupon, CouponCheck, CouponFunder, CouponKind, CouponModule, CouponPatch, CouponState, ManagedCoupon, NewCoupon } from '@/types/coupon';

/** Businesses whose orders take coupons; the API refuses a vendor coupon for any other. */
const COUPON_MODULES: readonly BusinessModule[] = ['pod', 'events', 'coaching', 'turf', 'stays', 'shop', 'gigs', 'salon', 'clinic', 'halls', 'gym', 'grocery'];

/** The vendor's businesses a coupon can work at. */
export const couponShops = (businesses: readonly Pick<Business, 'id' | 'name' | 'module'>[]) =>
  businesses.filter((b) => COUPON_MODULES.includes(b.module)).map((b) => ({ id: b.id, name: b.name }));

/** What a Ruxstar coupon can work on, as the console offers it. */
export const WORKS_ON: { key: CouponModule; label: string; what: string }[] = [
  { key: 'pod', label: 'Print orders', what: 'print orders' },
  { key: 'events', label: 'Event tickets', what: 'event tickets' },
  { key: 'coaching', label: 'Coaching fees', what: 'coaching fees' },
  { key: 'turf', label: 'Ground bookings', what: 'ground bookings' },
  { key: 'stays', label: 'PG and hostel stays', what: 'PG and hostel stays' },
  { key: 'shop', label: 'Local shop orders', what: 'local shop orders' },
  { key: 'gigs', label: 'Freelance orders', what: 'freelance orders' },
  { key: 'salon', label: 'Salon and spa appointments', what: 'salon and spa appointments' },
  { key: 'clinic', label: 'Clinic appointments', what: 'clinic appointments' },
  { key: 'halls', label: 'Function hall bookings', what: 'function hall bookings' },
  { key: 'gym', label: 'Gym memberships', what: 'gym memberships' },
  { key: 'grocery', label: 'Grocery orders', what: 'grocery orders' },
];

const andList = (words: string[]) => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/** Where a coupon works: the vendor's businesses, or for Ruxstar's, what it works on. */
export function worksAtLine(c: Pick<ManagedCoupon, 'businesses' | 'modules'>): string {
  if (c.businesses.length) return c.businesses.map((b) => b.name).join(', ');
  const on = WORKS_ON.filter((m) => c.modules.includes(m.key));
  if (!on.length || (on.length === 1 && on[0]!.key === 'pod')) return 'Every print shop';
  return `Every business, on ${andList(on.map((m) => m.what))}`;
}

/** "Organiser offer", or "Ruxstar offer" when Ruxstar pays for it. `owner` is who runs the business: Shop, Organiser, Institute. */
export const offerLabel = (fundedBy: CouponFunder, owner = 'Shop') => (fundedBy === 'ruxstar' ? 'Ruxstar offer' : `${owner} offer`);

/** The coupon to show and send for `code`: applied when the API's check of that same code found no problem. */
export function couponState(result: CouponCheck | null | undefined, code: string | null, owner = 'Shop') {
  const checked = code && result?.checked?.code === code ? result.checked : null;
  if (!checked || checked.problem !== null) return { applied: null, discount: 0, problem: checked?.problem ?? null };
  const offer = result?.offers.find((o) => o.code === checked.code);
  return { applied: { code: checked.code, label: offer ? offerLabel(offer.fundedBy, owner) : null }, discount: checked.discount, problem: null };
}

/** "₹50 off with SAVE50 · Organiser offer", for an order that had a discount. */
export const discountLine = (discount: number, coupon: Pick<AppliedCoupon, 'code' | 'fundedBy'> | null | undefined, owner = 'Shop') =>
  `${money(discount)} off${coupon ? ` with ${coupon.code} · ${offerLabel(coupon.fundedBy, owner)}` : ''}`;

export const STATE: Record<CouponState, { label: string; tone: 'neutral' | 'success' | 'warning' }> = {
  active: { label: 'Active', tone: 'success' },
  scheduled: { label: 'Starts later', tone: 'neutral' },
  ended: { label: 'Ended', tone: 'neutral' },
  used_up: { label: 'Used up', tone: 'warning' },
  off: { label: 'Off', tone: 'neutral' },
};

/** A flat coupon takes at most ₹10,000 off, and a percent coupon's most-off is the same. */
export const MAX_OFF_RUPEES = 10_000;
export const MAX_USES = 1_000_000;
export const MAX_PER_CUSTOMER = 100;
const MAX_MIN_ORDER_RUPEES = 5_00_000;

export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
const decimals = (text: string) => text.replace(/[^0-9.]/g, '').replace(/(\.\d{0,2}).*$/, '$1');
const wholes = (text: string) => text.replace(/\D/g, '').slice(0, 7);
export const cleanAmount = decimals;
export const cleanCount = wholes;

const paiseOf = (rupees: string) => Math.round(Number(rupees) * 100);
const rupeesOf = (paise: number) => String(paise / 100);

/** A day in India as `YYYY-MM-DD`. */
export const dayKeyOf = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 10);
/** A coupon starts at the beginning of its first day and ends at the end of its last, in India. */
export const startOf = (key: string) => `${key}T00:00:00+05:30`;
export const endOf = (key: string) => `${key}T23:59:59+05:30`;

export const usesLine = (c: Pick<ManagedCoupon, 'used' | 'limit'>) => (c.limit !== null ? `${c.used} of ${c.limit} used` : `${c.used} used`);
export const perCustomerLine = (c: Pick<ManagedCoupon, 'perCustomer'>) =>
  c.perCustomer === null ? 'No limit' : c.perCustomer === 1 ? 'Once' : `${c.perCustomer} times`;

/** What the form holds, as typed. Empty dates mean "today" and "no end"; empty limits mean none. */
export interface CouponDraft {
  code: string;
  kind: CouponKind;
  value: string;
  cap: string;
  minOrder: string;
  starts: string;
  ends: string;
  limit: string;
  perCustomer: string;
  firstOrderOnly: boolean;
  listed: boolean;
  businessIds: string[];
  /** Ruxstar's coupons only. */
  modules: CouponModule[];
}

export const emptyDraft = (): CouponDraft => ({
  code: '',
  kind: 'percent',
  value: '',
  cap: '',
  minOrder: '',
  starts: '',
  ends: '',
  limit: '',
  perCustomer: '1',
  firstOrderOnly: false,
  listed: true,
  businessIds: [],
  modules: ['pod'],
});

export const draftOf = (c: ManagedCoupon): CouponDraft => ({
  code: c.code,
  kind: c.kind,
  value: c.kind === 'percent' ? String(c.value) : rupeesOf(c.value),
  cap: c.cap !== null ? rupeesOf(c.cap) : '',
  minOrder: c.minOrder ? rupeesOf(c.minOrder) : '',
  starts: c.startsAt ? dayKeyOf(c.startsAt) : '',
  ends: c.endsAt ? dayKeyOf(c.endsAt) : '',
  limit: c.limit !== null ? String(c.limit) : '',
  perCustomer: c.perCustomer !== null ? String(c.perCustomer) : '',
  firstOrderOnly: c.firstOrderOnly,
  listed: c.listed,
  businessIds: c.businesses.map((b) => b.id),
  modules: WORKS_ON.filter((m) => c.modules.includes(m.key)).map((m) => m.key),
});

export type DraftErrors = Partial<Record<'code' | 'value' | 'cap' | 'minOrder' | 'ends' | 'limit' | 'perCustomer' | 'shops' | 'modules', string>>;

/**
 * What's wrong with the draft, field by field. `creating` checks the code and discount, which can't change later;
 * `needsModules` checks what a new Ruxstar coupon works on.
 */
export function draftErrors(
  d: CouponDraft,
  { creating, needsShops, needsModules = false, today }: { creating: boolean; needsShops: boolean; needsModules?: boolean; today: string },
): DraftErrors {
  const errors: DraftErrors = {};
  if (creating && needsModules && !d.modules.length) errors.modules = 'Pick at least one';
  if (creating) {
    if (!/^[A-Z0-9]{4,16}$/.test(d.code)) errors.code = '4 to 16 letters and digits';
    const value = Number(d.value);
    if (d.kind === 'percent' && !(Number.isInteger(value) && value >= 1 && value <= 100)) errors.value = 'A whole number from 1 to 100';
    if (d.kind === 'flat' && !(d.value && paiseOf(d.value) >= 100 && value <= MAX_OFF_RUPEES)) errors.value = `From ₹1 to ₹${MAX_OFF_RUPEES.toLocaleString('en-IN')}`;
    if (d.kind === 'percent' && d.cap && !(paiseOf(d.cap) >= 100 && Number(d.cap) <= MAX_OFF_RUPEES)) {
      errors.cap = `From ₹1 to ₹${MAX_OFF_RUPEES.toLocaleString('en-IN')}, or empty for no most`;
    }
  }
  if (d.minOrder && Number(d.minOrder) > MAX_MIN_ORDER_RUPEES) errors.minOrder = 'Up to ₹5,00,000, or empty for none';
  if (d.ends && (d.ends < today || (d.starts && d.ends < d.starts))) errors.ends = 'Pick a day on or after the start';
  if (d.limit && !(Number(d.limit) >= 1 && Number(d.limit) <= MAX_USES)) errors.limit = 'At least 1, or empty for no limit';
  if (d.perCustomer && !(Number(d.perCustomer) >= 1 && Number(d.perCustomer) <= MAX_PER_CUSTOMER)) errors.perCustomer = `1 to ${MAX_PER_CUSTOMER}, or empty for no limit`;
  if (needsShops && !d.businessIds.length) errors.shops = 'Pick at least one shop';
  return errors;
}

const terms = (d: CouponDraft) => ({
  minOrder: d.minOrder ? paiseOf(d.minOrder) : 0,
  startsAt: d.starts ? startOf(d.starts) : null,
  endsAt: d.ends ? endOf(d.ends) : null,
  limit: d.limit ? Number(d.limit) : null,
  perCustomer: d.perCustomer ? Number(d.perCustomer) : null,
  firstOrderOnly: d.firstOrderOnly,
  listed: d.listed,
});

export function newCouponOf(d: CouponDraft, withShops: boolean, withModules = false): NewCoupon {
  return {
    code: d.code,
    kind: d.kind,
    value: d.kind === 'percent' ? Number(d.value) : paiseOf(d.value),
    ...(d.kind === 'percent' ? { cap: d.cap ? paiseOf(d.cap) : null } : {}),
    ...terms(d),
    ...(withShops ? { businessIds: d.businessIds } : {}),
    ...(withModules ? { modules: d.modules } : {}),
  };
}

/** Only what changed since `before`. A start that has already passed isn't sent again. */
export function patchOf(d: CouponDraft, before: ManagedCoupon, withShops: boolean): CouponPatch {
  const next = terms(d);
  const was = terms(draftOf(before));
  const patch: CouponPatch = {};
  for (const key of Object.keys(next) as (keyof typeof next)[]) {
    if (next[key] !== was[key]) Object.assign(patch, { [key]: next[key] });
  }
  if (before.state !== 'scheduled') delete patch.startsAt;
  if (withShops && [...d.businessIds].sort().join() !== before.businesses.map((b) => b.id).sort().join()) patch.businessIds = d.businessIds;
  return patch;
}
