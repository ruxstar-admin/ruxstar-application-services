import type { Ionicons } from '@expo/vector-icons';
import type { Business, BusinessCatalog, BusinessMissing, BusinessModule, BusinessType } from '@/types/business';

/** Icons and the short label for lists; the catalog has the full category names and descriptions. */
export const BUSINESS_MODULES: Record<BusinessModule, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  pod: { label: 'Print on demand', icon: 'print-outline' },
  events: { label: 'Events', icon: 'calendar-outline' },
  coaching: { label: 'Coaching', icon: 'school-outline' },
  stays: { label: 'Stays', icon: 'bed-outline' },
  turf: { label: 'Sports & turf', icon: 'football-outline' },
  shop: { label: 'Local shops', icon: 'bag-handle-outline' },
  gigs: { label: 'Freelancers', icon: 'briefcase-outline' },
  salon: { label: 'Salon & spa', icon: 'cut-outline' },
  clinic: { label: 'Hospitals & clinics', icon: 'medkit-outline' },
  halls: { label: 'Function halls & banquets', icon: 'business-outline' },
  gym: { label: 'Gyms & fitness', icon: 'barbell-outline' },
  grocery: { label: 'Groceries', icon: 'basket-outline' },
};

/** Installed builds can be older than the API, which may already send a module they have never heard of. */
export const isKnownModule = (module: string): module is BusinessModule => Object.prototype.hasOwnProperty.call(BUSINESS_MODULES, module);

const UNKNOWN_MODULE: { label: string; icon: keyof typeof Ionicons.glyphMap } = { label: 'Business', icon: 'storefront-outline' };

/** The label and icon for a module from the API, with a plain fallback for one this build doesn't know. */
export const moduleInfo = (module: string) => (isKnownModule(module) ? BUSINESS_MODULES[module] : UNKNOWN_MODULE);

type CategoryState = Pick<BusinessCatalog['categories'][number], 'module' | 'live' | 'beta' | 'signupsOpen'>;

/**
 * A module as the catalog says it is for the signed-in person: testers and Ruxstar staff see a switched-off
 * one as live, with `beta` set. A module the catalog doesn't list is closed.
 */
export function moduleState(categories: readonly CategoryState[], module: BusinessModule) {
  const c = categories.find((x) => x.module === module);
  return { live: !!c?.live, beta: !!c?.live && !!c.beta, signupsOpen: !!c?.live && !!c.signupsOpen };
}

/** The modules open to this person only because they test them or are Ruxstar staff. */
export const betaModules = (categories: readonly CategoryState[]): ReadonlySet<BusinessModule> =>
  new Set(categories.filter((c) => c.live && c.beta).map((c) => c.module));

/** For places that can only show text, such as a dropdown option; elsewhere a "Beta" badge sits beside the name. */
export const betaLabel = (label: string, beta: boolean) => (beta ? `${label} · Beta` : label);

export const TYPE_ICONS: Record<BusinessType, keyof typeof Ionicons.glyphMap> = {
  print_shop: 'print-outline',
  concert: 'musical-notes-outline',
  sports_event: 'trophy-outline',
  meetup: 'people-outline',
  coaching: 'school-outline',
  pg: 'home-outline',
  hostel: 'bed-outline',
  coliving: 'people-circle-outline',
  turf: 'football-outline',
  sports_complex: 'trophy-outline',
  court: 'tennisball-outline',
  clothing: 'shirt-outline',
  electronics: 'phone-portrait-outline',
  grocery: 'basket-outline',
  gifts: 'gift-outline',
  bakery: 'cafe-outline',
  general_store: 'storefront-outline',
  freelancer: 'briefcase-outline',
  salon: 'cut-outline',
  spa: 'flower-outline',
  barber: 'cut-outline',
  beauty_parlour: 'sparkles-outline',
  clinic: 'medkit-outline',
  dental: 'happy-outline',
  hospital: 'medical-outline',
  diagnostic: 'flask-outline',
  function_hall: 'business-outline',
  banquet_hall: 'restaurant-outline',
  convention_centre: 'easel-outline',
  party_hall: 'balloon-outline',
  gym: 'barbell-outline',
  fitness_studio: 'body-outline',
  supermarket: 'cart-outline',
  kirana: 'storefront-outline',
  fruits_vegetables: 'nutrition-outline',
  dairy: 'water-outline',
};

export const MISSING_LABEL: Record<BusinessMissing, string> = {
  photo: 'a cover photo',
  phone: 'a phone number',
  location: 'a location',
  products: 'the products you print',
  area: 'where you deliver',
  pricing: 'prices for every product',
  gstin: 'a GSTIN, in the business details',
};

/** The one badge a business shows: on hold beats everything, then draft, then paused, open or closed. */
export function statusOf(b: Business): { label: string; tone: 'neutral' | 'success' | 'warning' | 'error' } {
  if (b.suspension) return { label: 'On hold', tone: 'error' };
  if (b.status === 'draft') return { label: 'Draft', tone: 'neutral' };
  if (!b.moduleLive) return { label: 'Paused', tone: 'warning' };
  return b.open ? { label: 'Open', tone: 'success' } : { label: 'Closed', tone: 'neutral' };
}

export type StatusFilter = 'open' | 'closed' | 'draft';
/** The dashboard's three counts; on hold and paused are in none of them. */
export const inStatus = (b: Business, status: StatusFilter) => statusOf(b).label.toLowerCase() === status;

/** "Events and tournaments · Concerts & live shows"; a category and type with the same name show once. */
export const kindLine = (category: string, type: string) => (category === type ? type : `${category} · ${type}`);

/** "a, b and c" */
export const listOf = (items: string[]) => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
