import type { StaffTrip } from '@/types/admin';
import { canStop, cancelText, orderStatusText, tripStatusText, tripWho, triesText } from '../deliveries';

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

  it('stops a trip only before the rider has the parcel', () => {
    expect([null, trip(), trip({ status: 'accepted' }), trip({ status: 'picked_up' }), trip({ status: 'delivered' })].map(canStop)).toEqual([false, true, true, false, false]);
    expect(triesText(2)).toBe('2 of 3 Ruxstar partner tries left');
  });
});
