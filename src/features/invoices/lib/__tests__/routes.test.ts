import type { Invoice } from '@/types/invoice';
import { orderHref } from '../routes';

jest.mock('@/services/invoice-service', () => ({ InvoiceService: {} }));
jest.mock('@/stores/auth-store', () => ({ useAuthStore: jest.fn() }));

const sold = (type: Invoice['order']['type'], listingId?: string) => ({ order: { type, id: 'o1', orderNo: 10, listingId } });

describe('orderHref for the business that sold it', () => {
  it('opens the order or booking', () => {
    expect(orderHref(sold('pod_order'), 'vendor')).toEqual({ pathname: '/(vendor)/sale/[id]', params: { id: 'o1' } });
    expect(orderHref(sold('shop_order'), 'vendor')).toEqual({ pathname: '/(customer)/store-desk/order/[id]', params: { id: 'o1' } });
    expect(orderHref(sold('stay_reservation'), 'vendor')).toEqual({ pathname: '/(customer)/stays-desk/order/[id]', params: { id: 'o1' } });
    expect(orderHref(sold('turf_booking'), 'vendor')).toEqual({ pathname: '/(customer)/ground-desk/booking/[id]', params: { id: 'o1' } });
  });

  it("opens an event's or course's list of people, when it is known", () => {
    expect(orderHref(sold('event_order', 'e1'), 'vendor')).toEqual({ pathname: '/(vendor)/events/[id]/bookings', params: { id: 'e1' } });
    expect(orderHref(sold('coaching_order', 'c1'), 'vendor')).toEqual({ pathname: '/(vendor)/courses/[id]/students', params: { id: 'c1' } });
    expect(orderHref(sold('event_order'), 'vendor')).toBeNull();
  });
});
