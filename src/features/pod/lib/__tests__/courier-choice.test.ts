import { arrivalText, pickedText } from '../courier-choice';

const picked = { name: 'Delhivery', charge: 9000, due: '2027-01-08' };

describe('picking a courier', () => {
  it('shows a date only when the courier gives one', () => {
    expect(arrivalText('2027-01-08')).toMatch(/^Arrives around Fri,? 8 Jan$/);
    expect(arrivalText(null)).toBe('The courier gives no arrival date');
  });

  it('tells the customer and the shop which courier was picked, until one has the parcel', () => {
    const order = { pickedCourier: picked, courier: null, status: 'accepted' as const };
    expect(pickedText(order, false)).toMatch(/^Coming by Delhivery\. Arrives around Fri,? 8 Jan\.$/);
    expect(pickedText(order, true)).toBe('The customer chose Delhivery and paid ₹90 for it. It is booked when you mark the order ready.');
    expect(pickedText({ ...order, readyMoved: { from: 'a', reason: 'b', at: 'c' } }, false)).toBe('Coming by Delhivery.');
    expect(pickedText({ ...order, courier: { name: 'Delhivery', reference: '1', trackingUrl: null, at: 'x' } }, false)).toBeNull();
    expect(pickedText({ ...order, status: 'cancelled' }, false)).toBeNull();
    expect(pickedText({ status: 'accepted' }, true)).toBeNull();
  });
});
