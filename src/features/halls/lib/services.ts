import { money } from '@/features/vendor/lib/pod';
import type { BookedService, OutsideRule, PackageView, RoyaltyBasis, ServiceInput, ServicePick, ServiceView } from '@/types/halls';

const MAX_PRICE = 2_00_000_00;

/** Asked about every package. */
export const MAIN_SERVICES = ['Sound', 'DJ', 'Stage Decoration'];
export const MORE_SERVICES = ['Catering', 'Photography', 'Videography', 'Lighting', 'LED Screens', 'Floral Decoration', 'Generators'];
export const OUTSIDE: Record<OutsideRule, string> = { not_allowed: 'Not allowed', free: 'Allowed free', royalty: 'Allowed with royalty' };
export const BASIS: Record<RoyaltyBasis, string> = { event: 'per event', session: 'per session' };
export const ROYALTY_NOTE = 'A royalty is what the venue charges for letting in someone from outside. Your provider bills you separately.';

/** Whether to offer the hall with no package: not when the venue has its own hall-only package, which is the same thing. */
export const offersBareHall = (packages: readonly Pick<PackageView, 'kind' | 'status'>[]) => !packages.some((p) => p.kind === 'hall_only' && p.status === 'live');

/** "Bring your own: ₹1,000 royalty per event". */
export const outsideText = (s: Pick<ServiceView, 'outside' | 'royalty' | 'basis'>) =>
  s.outside === 'not_allowed'
    ? 'Bringing your own isn’t allowed'
    : s.outside === 'free'
      ? 'Bring your own: free'
      : `Bring your own: ${money(s.royalty ?? 0)} royalty ${BASIS[s.basis ?? 'event']}`;
export const venueServiceText = (s: Pick<ServiceView, 'price'>) => (s.price === null ? 'The venue doesn’t offer it' : `The venue’s own: ${money(s.price)}`);
export const bookedServiceText = (s: Pick<BookedService, 'name' | 'by' | 'price' | 'basis'>) =>
  s.by === 'venue' ? `${s.name}, by the venue` : s.price > 0 ? `${s.name}, your own: royalty ${BASIS[s.basis ?? 'event']}` : `${s.name}, your own: free`;

/** The picks as lines of the bill. A service is the venue's or the customer's, never both. */
export const pickedServices = (pkg: Pick<PackageView, 'services'> | null, picks: readonly ServicePick[]): BookedService[] =>
  (pkg?.services ?? []).flatMap((s) => {
    const by = picks.find((p) => p.id === s.id)?.by;
    if (!by) return [];
    const royalty = by === 'outside' && s.outside === 'royalty';
    return [{ id: s.id, name: s.name, by, price: by === 'venue' ? (s.price ?? 0) : royalty ? (s.royalty ?? 0) : 0, basis: royalty ? s.basis : null }];
  });

// The owner's form.

export interface ServiceDraft {
  key: string;
  id?: string;
  name: string;
  /** Sound, DJ and decoration: always there, and only saved once answered. */
  main: boolean;
  description: string;
  price: string;
  outside: OutsideRule | null;
  royalty: string;
  basis: RoyaltyBasis;
  live: boolean;
}

const same = (a: string, b: string) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();
const rupees = (paise: number | null) => (paise === null ? '' : String(paise / 100));
const priceOf = (text: string): number | null => {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text.trim())) return null;
  const paise = Math.round(Number(text) * 100);
  return paise >= 100 && paise <= MAX_PRICE ? paise : null;
};
const blank = (name: string, main: boolean, key: string): ServiceDraft => ({ key, name, main, description: '', price: '', outside: null, royalty: '', basis: 'event', live: true });

export const addService = (list: readonly ServiceDraft[], name: string): ServiceDraft[] => {
  const last = list.reduce((n, d) => Math.max(n, d.key.startsWith('new-') ? Number(d.key.slice(4)) : 0), 0);
  return [...list, blank(name, false, `new-${last + 1}`)];
};
/** Suggestions not in the package yet. */
export const servicesLeft = (list: readonly ServiceDraft[]) => MORE_SERVICES.filter((m) => !list.some((d) => same(d.name, m)));

export function serviceDrafts(services: readonly ServiceView[] = []): ServiceDraft[] {
  const isMain = (name: string) => MAIN_SERVICES.some((m) => same(m, name));
  const draft = (s: ServiceView): ServiceDraft => ({
    key: s.id,
    id: s.id,
    name: s.name,
    main: isMain(s.name),
    description: s.description ?? '',
    price: rupees(s.price),
    outside: s.outside,
    royalty: rupees(s.royalty),
    basis: s.basis ?? 'event',
    live: s.status === 'live',
  });
  const main = MAIN_SERVICES.map((name) => {
    const had = services.find((s) => same(s.name, name));
    return had ? draft(had) : blank(name, true, name);
  });
  return [...main, ...services.filter((s) => !isMain(s.name)).map(draft)];
}

/** Sound, DJ and decoration left untouched aren't part of the package yet. */
export const serviceUsed = (d: ServiceDraft) => !d.main || d.outside !== null || d.price.trim() !== '' || !!d.id;

export function serviceErrors(list: readonly ServiceDraft[]): Record<string, string> {
  const e: Record<string, string> = {};
  for (const [i, d] of list.entries()) {
    if (!serviceUsed(d)) continue;
    if (d.name.trim().length < 2) e[`${d.key}.name`] = 'Name the service';
    else if (list.findIndex((x) => same(x.name, d.name)) !== i) e[`${d.key}.name`] = 'This service is in the package already';
    if (d.price.trim() && priceOf(d.price) === null) e[`${d.key}.price`] = 'From ₹1 to ₹2,00,000, or leave it empty';
    if (!d.outside) e[`${d.key}.outside`] = 'Pick one';
    if (d.outside === 'royalty' && priceOf(d.royalty) === null) e[`${d.key}.royalty`] = 'Enter the royalty, from ₹1 to ₹2,00,000';
  }
  return e;
}

export const serviceInputs = (list: readonly ServiceDraft[]): ServiceInput[] =>
  list.filter(serviceUsed).map((d) => ({
    ...(d.id ? { id: d.id } : {}),
    name: d.name.trim(),
    description: d.description.trim() || null,
    price: priceOf(d.price),
    outside: d.outside ?? 'not_allowed',
    royalty: d.outside === 'royalty' ? priceOf(d.royalty) : null,
    basis: d.outside === 'royalty' ? d.basis : null,
    status: d.live ? 'live' : 'paused',
  }));

/** What customers will see, once the form has no mistakes. */
export const servicePreview = (list: readonly ServiceDraft[]): ServiceView[] =>
  Object.keys(serviceErrors(list)).length
    ? []
    : serviceInputs(list).map((s, i) => ({
        id: String(i),
        name: s.name,
        description: s.description ?? null,
        price: s.price ?? null,
        outside: s.outside,
        royalty: s.royalty ?? null,
        basis: s.basis ?? null,
        status: s.status ?? 'live',
      }));
