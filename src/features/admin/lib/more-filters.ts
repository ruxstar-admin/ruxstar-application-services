import { BUSINESS_MODULES } from '@/features/vendor/lib/business-modules';
import { reversed } from '@/features/vendor/lib/days';
import type { BusinessFilter, PeopleFilter } from '@/types/admin';
import type { BusinessModule } from '@/types/business';

/** The less-used filters of People and Businesses. The website has the same ones with the same words. */

export const MODULE_CHOICES = (Object.keys(BUSINESS_MODULES) as BusinessModule[]).map((key) => ({ key: key as string, label: BUSINESS_MODULES[key].label }));

export const ROLES = [
  { key: '', label: 'Everyone' },
  { key: 'customer', label: 'Customers' },
  { key: 'vendor', label: 'Vendors' },
  { key: 'delivery', label: 'Delivery partners' },
] as const;

export const JOINED = [
  { key: '', label: 'Any time' },
  { key: 'today', label: 'Joined today' },
  { key: 'week', label: 'Joined this week' },
] as const;

export const SEGMENTS = [
  { key: '', label: 'All vendors' },
  { key: 'new', label: 'New: live in the last 30 days' },
  { key: 'active', label: 'Active: sold in the last 30 days' },
  { key: 'quiet', label: 'Quiet: no sales for 30 days' },
] as const;

export type VendorFilter = Pick<BusinessFilter, 'segment' | 'city' | 'from' | 'to'>;
type Params = Record<string, string | string[] | undefined>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value: unknown) => (typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(value)) ? value : undefined);
const oneOf = (value: unknown, options: readonly { key: string }[]) => (typeof value === 'string' && value && options.some((o) => o.key === value) ? value : undefined);
const words = (value: unknown, most: number) => (typeof value === 'string' && value.trim().length >= 2 ? value.trim().slice(0, most) : undefined);

/** Drops what isn't set or can't be asked for: a one-letter city, or an end before the start. */
function clean<T extends { from?: string; to?: string }>(values: T): T {
  const { from, to } = values;
  const all = { ...values, ...(reversed({ from, to }) ? { from: undefined, to: undefined } : {}) };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as T;
}

export const peopleFilter = (p: Params): PeopleFilter =>
  clean({
    verified: p.verified === '1' ? true : undefined,
    joined: day(p.from) || day(p.to) ? undefined : (oneOf(p.joined, JOINED) as PeopleFilter['joined']),
    from: day(p.from),
    to: day(p.to),
    city: words(p.city, 60),
    college: words(p.college, 80),
    role: oneOf(p.role, ROLES) as PeopleFilter['role'],
    interest: oneOf(p.interest, MODULE_CHOICES) as BusinessModule | undefined,
  });

export const vendorFilter = (p: Params): VendorFilter =>
  clean({ from: day(p.from), to: day(p.to), city: words(p.city, 60), segment: oneOf(p.segment, SEGMENTS) as VendorFilter['segment'] });

export const howMany = (filter: object) => {
  const { from, to, ...rest } = filter as { from?: string; to?: string };
  return Object.keys(rest).length + (from || to ? 1 : 0);
};
