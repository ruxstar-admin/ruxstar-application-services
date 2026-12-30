import { buyNow, type Cart, type CartLine } from '@/features/store/lib/cart';
import type { OfferAction } from '@/types/social';
import { OFFER_ACTION, offerHref, offerPrice } from '../offer';

const item = { id: 'item', page: 'page' };

describe('offerPrice', () => {
  it('says what the price is for', () => {
    expect(offerPrice({ price: 50_000, per: 'month' })).toBe('From ₹500 a month');
    expect(offerPrice({ price: 50_000, per: null })).toBe('From ₹500');
    expect(offerPrice({ price: null, per: 'slot' })).toBeNull();
  });
});

describe('offerHref', () => {
  it('opens the item itself, and carries it into the booking', () => {
    expect(offerHref('shop', item)).toEqual({ pathname: '/(customer)/store/product/[id]', params: { id: 'item' } });
    expect(offerHref('grocery', item)).toEqual({ pathname: '/(customer)/grocery/product/[id]', params: { id: 'item' } });
    expect(offerHref('pod', item, 'customize')).toEqual({ pathname: '/(customer)/pod/new/[shopId]', params: { shopId: 'page', product: 'item' } });
    expect(offerHref('salon', item, 'book')).toEqual({ pathname: '/(customer)/appointments/[module]/book/[id]', params: { module: 'salon', id: 'page', service: 'item' } });
    expect(offerHref('coaching', item, 'demo')).toEqual({ pathname: '/(customer)/coaching/book/[id]', params: { id: 'page', kind: 'demo' } });
    expect(offerHref('turf', item, 'slot')).toEqual({ pathname: '/(customer)/turf/[id]', params: { id: 'page' } });
  });

  it('has words for every button', () => {
    const all: OfferAction[] = ['buy', 'cart', 'customize', 'enroll', 'demo', 'rooms', 'slot', 'hire', 'book', 'dates', 'join'];
    expect(all.every((a) => OFFER_ACTION[a].length > 3)).toBe(true);
  });
});

describe('buyNow', () => {
  const limits = { maxLines: 5, maxQuantity: 10 };
  const line = (quantity: number, variantId = 'v1'): CartLine => ({ productId: 'p', variantId, title: 'Tee', options: [], photoUrl: null, price: 100, mrp: null, stock: 3, quantity });
  const shop = { id: 's', name: 'Shop' };

  it('sets the quantity, so a second tap never doubles it', () => {
    const once = buyNow(null, shop, line(2), limits) as { cart: Cart };
    const twice = buyNow(once.cart, shop, line(2), limits) as { cart: Cart };
    expect(twice.cart.lines.map((l) => l.quantity)).toEqual([2]);
  });

  it('keeps other items of the shop, never passes the stock, and asks before clearing another shop', () => {
    const cart: Cart = { store: shop, lines: [line(1, 'v2')] };
    expect(buyNow(cart, shop, line(9), limits)).toMatchObject({ cart: { lines: [{ variantId: 'v2', quantity: 1 }, { variantId: 'v1', quantity: 3 }] } });
    expect(buyNow(cart, { id: 'x', name: 'Other' }, line(1), limits)).toMatchObject({ problem: 'other_store' });
    expect(buyNow(cart, { id: 'x', name: 'Other' }, line(1), limits, true)).toMatchObject({ cart: { store: { id: 'x' }, lines: [{ variantId: 'v1' }] } });
  });
});
