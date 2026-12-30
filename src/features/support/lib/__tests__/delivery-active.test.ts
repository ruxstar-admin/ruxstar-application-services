import { deliveryActive } from '@/features/support/lib/support';

test('delivery help shows only while an order is still coming to the door', () => {
  expect(['accepted', 'printing', 'ready', 'packed', 'out_for_delivery'].every((status) => deliveryActive({ status }))).toBe(true);
  expect(['awaiting_payment', 'placed', 'paid', 'ready_for_pickup', 'delivered', 'cancelled'].some((status) => deliveryActive({ status }))).toBe(false);
  expect(deliveryActive({ status: 'packed', method: 'pickup' })).toBe(false);
});
