import type { StaffTrip } from '@/types/admin';
import { canStop, cancelText, chargeText, courierHasIt, orderStatusText, slipProblem, wayText, tripStatusText, tripWho, triesText } from '../deliveries';

const trip = (over: Partial<StaffTrip> = {}): StaffTrip => ({ id: 't1', carrier: 'partner', status: 'offered', rider: null, cancel: null, timeline: [], ...over });

describe('deliveries', () => {
  it('names the order and the trip separately', () => {
    expect(orderStatusText('packed')).toBe('Packed');
    expect(tripStatusText(null)).toBe('No rider sent yet');
    expect(tripStatusText(trip({ status: 'cancelled' }))).toBe('Cancelled');
  });

  it('says who had it and who cancelled it, and why', () => {
    const t = trip({ status: 'cancelled', rider: 'Asha', cancel: { by: 'rider', reason: 'Tyre puncture', at: '2026-12-29T10:00:00Z' } });
    expect(tripWho(t)).toBe('Ruxstar partner · Asha');
    expect(cancelText(t)).toBe('Cancelled by the rider: Tyre puncture');
    expect(cancelText(trip())).toBeNull();
  });

  it('names the courier that has the parcel, and checks its details before sending', () => {
    const courier = { name: 'Blue Dart', reference: 'AWB12345', trackingUrl: null, at: '2026-12-29T10:00:00Z' };
    expect(wayText({ trip: trip(), courier })).toBe('Blue Dart · AWB12345');
    expect(wayText({ trip: null, courier: null })).toBe('No rider sent yet');
    expect([courierHasIt({ courier, orderStatus: 'out_for_delivery' }), courierHasIt({ courier, orderStatus: 'delivered' })]).toEqual([true, false]);
    const slip = { name: 'Blue Dart', reference: 'AWB12345', trackingUrl: '' };
    expect(slipProblem(slip)).toBeNull();
    expect(slipProblem({ ...slip, name: ' ' })).toMatch(/courier company/);
    expect(slipProblem({ ...slip, reference: 'A 1' })).toMatch(/tracking number/);
    expect(slipProblem({ ...slip, trackingUrl: 'http://x.test' })).toMatch(/https/);
  });

  it('stops a trip only before the rider has the parcel', () => {
    expect([null, trip(), trip({ status: 'accepted' }), trip({ status: 'picked_up' }), trip({ status: 'delivered' })].map(canStop)).toEqual([false, true, true, false, false]);
    expect(triesText(2)).toBe('2 of 3 Ruxstar partner tries left');
  });
});

it('says how much more or less Shiprocket charged', () => {
  expect(chargeText({ taken: 6000, charged: 8500 })).toBe('The shop paid ₹60. Shiprocket charged ₹85, ₹25 more.');
  expect(chargeText({ taken: 6000, charged: 5000 })).toContain('₹10 less');
});
