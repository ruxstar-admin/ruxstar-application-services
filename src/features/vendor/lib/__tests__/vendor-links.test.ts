import { vendorOrderHref } from '../vendor-links';

describe('vendorOrderHref', () => {
  it('opens each kind of sale where the vendor works on it', () => {
    const path = (...args: Parameters<typeof vendorOrderHref>) => (vendorOrderHref(...args) as { pathname: string }).pathname;
    expect(path('pod', 'a')).toBe('/(vendor)/sale/[id]');
    expect(path('shop', 'a')).toBe('/(customer)/store-desk/order/[id]');
    expect(path('stays', 'a')).toBe('/(customer)/stays-desk/order/[id]');
    expect(vendorOrderHref('events', 'order', 'event')).toEqual({ pathname: '/(vendor)/events/[id]/bookings', params: { id: 'event' } });
  });
});
