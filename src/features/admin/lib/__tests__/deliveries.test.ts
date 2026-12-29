import type { StaffTrip } from '@/types/admin';
import { canStop, cancelText, chargeText, courierHasIt, offerLine, offerTags, orderStatusText, slipProblem, wayText, tripStatusText, tripWho, triesText, pausedLine, pausedProblem, readPaused, reportFacts, reportTitle } from '../deliveries';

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
  // Listed only for its missing proof: nothing is said about money.
  expect(chargeText({ taken: 6000, charged: 6000, noProof: true })).toBe('Delivered, but the courier has shown no photo or code yet. Ask the customer if it arrived.');
});

it('describes a courier offer without hiding what is uncertain', () => {
  const offer = { best: true, cheapest: false, fastest: true, hours: 30, returnCharge: 4000, history: true, affordable: true };
  expect(offerTags(offer)).toEqual(['Recommended', 'Fastest']);
  expect(offerLine(offer)).toBe('About 2 days · ₹40 more if it comes back');
  expect(offerLine({ ...offer, hours: null, returnCharge: 0, history: false, affordable: false })).toBe('No arrival time given · Little history, so less certain · More than the shop’s share');
});

it('reads paused couriers back as they were typed, and refuses what the server would', () => {
  const list = readPaused(' Delhivery, Blue Dart in Pune , DTDC in 411001');
  expect(list).toEqual([{ courier: 'Delhivery', area: null }, { courier: 'Blue Dart', area: 'pune' }, { courier: 'DTDC', area: '411001' }]);
  expect(pausedLine(list)).toBe('Delhivery, Blue Dart in Pune, DTDC in 411001');
  expect(pausedProblem(list)).toBeUndefined();
  expect(readPaused(' , ')).toEqual([]);
  expect(pausedProblem(readPaused('DTDC in 4110'))).toBeTruthy();
  expect(pausedProblem(readPaused('Xy'))).toBeTruthy();
});

it('says how a way of delivering did, without guessing what is not known', () => {
  const line = { way: 'courier' as const, courier: 'Blue Dart', automatic: true, orders: 5, delivered: 3, moving: 1, other: 1, failures: 2, returns: 1, assignMinutes: 4, deliveryMinutes: 2880, cost: 30000, stars: 4.5, ratings: 2 };
  expect(reportTitle(line)).toBe('Blue Dart · Automatic');
  expect(Object.fromEntries(reportFacts(line))).toMatchObject({ 'Success rate': '75%', 'Time to find someone': '4 min', 'Time to deliver': '2 days', Cost: '₹300', 'Customer rating': '4.5 of 5 (2)' });
  expect(Object.fromEntries(reportFacts({ ...line, way: 'shop', courier: null, delivered: 0, other: 0, deliveryMinutes: null, stars: null }))).toMatchObject({ 'Success rate': 'Not known', 'Time to find someone': 'Not needed', 'Time to deliver': 'Not known', 'Customer rating': 'None yet' });
});
