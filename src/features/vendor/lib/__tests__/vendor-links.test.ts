import { vendorOrderHref, businessLinks, moreBusinessLinks } from '../vendor-links';

describe('vendorOrderHref', () => {
  it('opens each kind of sale where the vendor works on it', () => {
    const path = (...args: Parameters<typeof vendorOrderHref>) => (vendorOrderHref(...args) as { pathname: string }).pathname;
    expect(path('pod', 'a')).toBe('/(vendor)/sale/[id]');
    expect(path('shop', 'a')).toBe('/(customer)/store-desk/order/[id]');
    expect(path('stays', 'a')).toBe('/(customer)/stays-desk/order/[id]');
    expect(vendorOrderHref('events', 'order', 'event')).toEqual({ pathname: '/(vendor)/events/[id]/bookings', params: { id: 'event' } });
  });
});

describe('businessLinks', () => {
  const at = (module: 'pod' | 'shop' | 'events', over = {}) => ({ id: 'b1', name: 'Shop', module, status: 'live' as const, suspension: null, ...over });
  const labels = (links: { label: string }[]) => links.map((l) => l.label);

  it('opens what a business sells and its orders', () => {
    expect(businessLinks(at('shop'))).toEqual([
      { label: 'Products', href: { pathname: '/(customer)/store-desk/[id]/products', params: { id: 'b1' } } },
      { label: 'Orders', href: { pathname: '/(customer)/store-desk/[id]', params: { id: 'b1' } } },
    ]);
    expect(labels(businessLinks(at('pod')))).toEqual(['Products', 'Orders']);
    expect(labels(businessLinks(at('events')))).toEqual(['Events', 'Scan tickets']);
  });

  it('keeps a business on hold to its orders and records', () => {
    const held = at('pod', { suspension: { reason: 'x' } });
    expect(labels(businessLinks(held as never))).toEqual(['Orders']);
    expect(labels(moreBusinessLinks(held as never))).toEqual(['Reviews', 'GST invoices', 'Activity']);
    expect(labels(moreBusinessLinks(at('pod')))).toEqual(['Prices', 'Team', 'Reviews', 'GST invoices', 'Activity']);
  });
});
