import type { Href } from 'expo-router';
import type { ModuleName, Stats, StatsModule, StatsModuleBlock } from '@/types/admin';

type ListingKind = NonNullable<StatsModuleBlock['listings']>['kind'];

const STATS_MODULES: readonly StatsModule[] = ['pod', 'events', 'coaching', 'turf', 'stays', 'shop', 'grocery', 'gigs', 'salon', 'clinic', 'halls', 'gym', 'delivery'];

export const isStatsModule = (m: ModuleName): m is StatsModule => (STATS_MODULES as readonly string[]).includes(m);

/** Where a module's numbers open: its console list, or its settings when it has none. */
export const MODULE_LIST: Record<StatsModule, Href> = {
  pod: '/(admin)/businesses',
  events: '/(admin)/events',
  coaching: '/(admin)/coaching',
  turf: '/(admin)/grounds',
  stays: '/(admin)/properties',
  shop: '/(admin)/stores',
  grocery: '/(admin)/grocery-stores',
  gigs: '/(admin)/freelancers',
  salon: { pathname: '/(admin)/places/[module]', params: { module: 'salon' } },
  clinic: { pathname: '/(admin)/places/[module]', params: { module: 'clinic' } },
  halls: '/(admin)/venues',
  gym: '/(admin)/gyms',
  delivery: { pathname: '/(admin)/modules/[module]', params: { module: 'delivery' } },
};

/** Where the listings counted on the dashboard are: a store's products and a freelancer's gigs have lists of their own. */
export function listingsHref(module: StatsModule, state: 'live' | 'takenDown'): Href {
  const status = state === 'live' ? 'live' : module === 'gym' ? 'suspended' : 'removed';
  if (module === 'shop') return { pathname: '/(admin)/store-products', params: { status } };
  if (module === 'grocery') return { pathname: '/(admin)/grocery-products', params: { status } };
  if (module === 'gigs') return { pathname: '/(admin)/gig-listings', params: { status } };
  if (module === 'salon' || module === 'clinic') return { pathname: '/(admin)/places/[module]', params: { module, status } };
  return { pathname: MODULE_LIST[module], params: { status } } as Href;
}

const LISTINGS: Record<ListingKind, string> = {
  event: 'Live events',
  course: 'Live courses',
  ground: 'Live grounds',
  property: 'Live PGs & hostels',
  product: 'Products on sale',
  gig: 'Live gigs',
  place: 'Live places',
  venue: 'Live venues',
  gym: 'Live gyms',
};

export const listingsLabel = (kind: ListingKind) => LISTINGS[kind] ?? 'Live listings';

export const ordersWord = (module: StatsModule) =>
  module === 'delivery' ? 'Trips' : module === 'turf' || module === 'stays' || module === 'halls' ? 'Bookings' : module === 'salon' || module === 'clinic' ? 'Appointments' : module === 'gym' ? 'Memberships' : 'Orders';

/** "Counted just now", "Counted 3 min ago", or the clock time after an hour. */
export function asOfText(iso: string, now: number = Date.now()): string {
  const minutes = Math.floor(Math.max(0, now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'Counted just now';
  if (minutes < 60) return `Counted ${minutes} min ago`;
  return `Counted at ${new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

/** Queues with at least one count this person may see. */
export const hasQueues = (q: Stats['queues']): q is NonNullable<Stats['queues']> => !!q && Object.values(q).some((n) => n !== null);

/** A module block with nothing this person may see. */
export const blockEmpty = (b: StatsModuleBlock) => !b.businesses && !b.listings && !b.orders && !b.money;

/** Blocks the dashboard can draw: a module this app knows, with something in it. */
export const shownBlocks = (blocks: StatsModuleBlock[] | undefined) => (blocks ?? []).filter((b) => isStatsModule(b.module) && !blockEmpty(b));
