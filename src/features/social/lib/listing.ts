import type { Href } from 'expo-router';
import type { PostBusiness } from '@/types/social';

/** The business's own public page and what its button says, or null while it is closed. Same words as the website. */
export function listingOf(business: Pick<PostBusiness, 'module' | 'listing'>): { href: Href; action: string } | null {
  const id = business.listing;
  if (!id) return null;
  switch (business.module) {
    case 'pod':
      return { href: { pathname: '/(customer)/pod/shop/[id]', params: { id } }, action: 'View shop' };
    case 'shop':
      return { href: { pathname: '/(customer)/store/[id]', params: { id } }, action: 'Shop now' };
    case 'grocery':
      return { href: { pathname: '/(customer)/grocery/[id]', params: { id } }, action: 'Shop now' };
    case 'coaching':
      return { href: { pathname: '/(customer)/coaching/[id]', params: { id } }, action: 'View course' };
    case 'stays':
      return { href: { pathname: '/(customer)/stays/[id]', params: { id } }, action: 'View rooms' };
    case 'turf':
      return { href: { pathname: '/(customer)/turf/[id]', params: { id } }, action: 'Book a slot' };
    case 'gigs':
      return { href: { pathname: '/(customer)/gigs/[id]', params: { id } }, action: 'View gig' };
    case 'salon':
    case 'clinic':
      return { href: { pathname: '/(customer)/appointments/[module]/[id]', params: { module: business.module, id } }, action: 'Book' };
    case 'halls':
      return { href: { pathname: '/(customer)/halls/[id]', params: { id } }, action: 'View hall' };
    case 'gym':
      return { href: { pathname: '/(customer)/gym/[id]', params: { id } }, action: 'View gym' };
    default:
      return null;
  }
}

export const EVENT_STATUS = { sold_out: 'Sold out', ended: 'Event over', cancelled: 'Cancelled' } as const;

/** Events a post can still link to: published, and not over. */
export const openEvents = <T extends { status: string; endsAt: string }>(events: T[], now = Date.now()) =>
  events.filter((e) => e.status === 'live' && Date.parse(e.endsAt) > now);
