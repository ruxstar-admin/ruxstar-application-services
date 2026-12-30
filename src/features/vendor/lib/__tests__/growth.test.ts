import { withOrder, ORDER_MAX, ORDER_ROOM } from '@/features/support/lib/support';
import type { Business } from '@/types/business';
import type { Found } from '@/types/vendor-dashboard';
import { createOptions } from '../create-options';
import { conversionText, foundHref, groupFound, ratingText, visitsCounted } from '../growth';

const shop = (id: string, module: string, suspension: unknown = null) => ({ id, name: id, module, suspension }) as unknown as Business;
const found = (over: Partial<Found>): Found => ({ kind: 'order', id: 'o1', module: 'pod', listingId: null, title: '', detail: '', business: 'A', businessId: 'a', ...over });

describe('vendor dashboard: add, search, customers and visits', () => {
  it('offers only what each business can add, and never for a suspended one', () => {
    const options = createOptions([shop('p', 'pod'), shop('s', 'shop'), shop('e', 'events', { reason: 'x' })]);
    expect(options.map((o) => [o.label, o.targets.map((t) => t.id)])).toEqual([
      ['Add product', ['p', 's']],
      ['New coupon', ['p', 's']],
      ['New post', ['p', 's']],
    ]);
    expect(options[1]!.targets[1]!.href).toEqual({ pathname: '/(vendor)/coupons/new', params: { business: 's' } });
    expect(createOptions([])).toEqual([]);
  });

  it('never shows a missing measurement as zero', () => {
    expect(conversionText({ visitors: 0, buyers: 0 })).toBeNull();
    expect(conversionText({ visitors: 3, buyers: 1 })).toBe('33.3%');
    expect(visitsCounted({ since: null, to: '2026-12-30' })).toBe(false);
    expect(visitsCounted({ since: '2026-12-31', to: '2026-12-30' })).toBe(false);
    expect(visitsCounted({ since: '2026-12-30', to: '2026-12-30' })).toBe(true);
  });

  it('says how many reviews wait for a reply', () => {
    expect(ratingText({ average: 4.5, count: 12, unanswered: 3 })).toBe('4.5 stars · 12 reviews · 3 without a reply');
    expect(ratingText({ average: 5, count: 1, unanswered: 0 })).toBe('5 stars · 1 review · All replied to');
  });

  it('groups results by kind and business, and opens each one', () => {
    const list = [found({}), found({ id: 'o2', business: 'B', businessId: 'b' }), found({ kind: 'invoice', id: 'i1' }), found({ id: 'o3' })];
    expect(groupFound(list).map((g) => [g.title, g.items.map((i) => i.id)])).toEqual([
      ['Orders · A', ['o1', 'o3']],
      ['Orders · B', ['o2']],
      ['Invoices · A', ['i1']],
    ]);
    expect(foundHref(list[2]!)).toEqual({ pathname: '/(vendor)/invoices/[id]', params: { id: 'i1' } });
    expect(foundHref(found({ kind: 'product', id: 'x', module: 'shop' }))).toMatchObject({ params: { id: 'a', product: 'x' } });
  });

  it('puts the order number at the top of a support message, within the room kept for it', () => {
    expect(withOrder(' #90000013 ', ' Late ')).toBe('Order number: 90000013\n\nLate');
    expect(withOrder('  ', ' Late ')).toBe('Late');
    expect(withOrder('9'.repeat(ORDER_MAX), '').length).toBeLessThanOrEqual(ORDER_ROOM);
  });
});
