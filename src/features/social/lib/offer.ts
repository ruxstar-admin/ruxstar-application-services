import type { Href } from 'expo-router';
import { money } from '@/features/vendor/lib/pod';
import type { Offer, OfferAction } from '@/types/social';

/** What the button of a tagged item says. Same words as the website. */
export const OFFER_ACTION: Record<OfferAction, string> = {
  buy: 'Buy now',
  cart: 'Add to cart',
  customize: 'Customize & print',
  enroll: 'Enroll now',
  demo: 'Book a demo',
  rooms: 'View rooms',
  slot: 'Book a slot',
  hire: 'Hire now',
  book: 'Book appointment',
  dates: 'Check dates',
  join: 'Join now',
};

/** "From ₹500 a month", or null without a price. */
export const offerPrice = (offer: Pick<Offer, 'price' | 'per'>): string | null =>
  offer.price === null ? null : `From ${money(offer.price)}${offer.per ? ` a ${offer.per}` : ''}`;

/** Where a tagged item, or its own button, opens. Buying and adding to the cart happen on the post itself. */
export function offerHref(module: string, offer: Pick<Offer, 'id' | 'page'>, action?: OfferAction): Href {
  const id = offer.page;
  switch (module) {
    case 'shop':
      return { pathname: '/(customer)/store/product/[id]', params: { id: offer.id } };
    case 'grocery':
      return { pathname: '/(customer)/grocery/product/[id]', params: { id: offer.id } };
    case 'pod':
      return { pathname: '/(customer)/pod/new/[shopId]', params: { shopId: id, product: offer.id } };
    case 'coaching':
      return action === 'demo'
        ? { pathname: '/(customer)/coaching/book/[id]', params: { id, kind: 'demo' } }
        : { pathname: '/(customer)/coaching/[id]', params: { id } };
    case 'stays':
      return { pathname: '/(customer)/stays/[id]', params: { id } };
    case 'turf':
      return { pathname: '/(customer)/turf/[id]', params: { id } };
    case 'gigs':
      return { pathname: '/(customer)/gigs/[id]', params: { id } };
    case 'salon':
    case 'clinic':
      return action === 'book'
        ? { pathname: '/(customer)/appointments/[module]/book/[id]', params: { module, id, service: offer.id } }
        : { pathname: '/(customer)/appointments/[module]/[id]', params: { module, id } };
    case 'halls':
      return { pathname: '/(customer)/halls/[id]', params: { id } };
    case 'gym':
      return { pathname: '/(customer)/gym/[id]', params: { id } };
    default:
      return { pathname: '/(customer)/events/[id]', params: { id } };
  }
}
