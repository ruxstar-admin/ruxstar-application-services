import type { Sending } from '@/types/order';
import { nextSteps } from '../order';
import { automaticNote, automaticText, dueText, failedText, parcelOf, parcelProblem, sendingText } from '../sending';

const courier = { name: 'Blue Dart', charge: 9500, status: null, labelUrl: 'https://labels.test/1.pdf', canCancel: true };
const sending = (part: Partial<Sending>): Sending => ({ state: 'finding', turn: null, why: null, hasParcel: true, courier: null, ...part });

describe('parcel weight and size', () => {
  it('takes whole grams and centimetres within the server limits', () => {
    const good = { grams: '500', length: '30', breadth: '20', height: '5' };
    expect(parcelProblem(good)).toBeNull();
    expect(parcelOf(good)).toEqual({ grams: 500, length: 30, breadth: 20, height: 5 });
    expect(parcelProblem({ ...good, grams: '49' })).toContain('grams');
    expect(parcelProblem({ ...good, grams: '30001' })).toContain('grams');
    expect(parcelProblem({ ...good, height: '0' })).toContain('cm');
    expect(parcelProblem({ ...good, length: '151' })).toContain('cm');
    expect(parcelProblem({ ...good, breadth: '' })).toContain('cm');
  });
});

describe("the courier's news", () => {
  it('shows only what the courier gave', () => {
    expect(dueText(null)).toBeNull();
    expect(dueText('2027-01-05')).toContain('5 Jan');
    expect(failedText(undefined)).toBeNull();
    expect(failedText({ attempt: 2, reason: 'Address incomplete' })).toBe('Delivery attempt 2 failed: Address incomplete');
    expect(failedText({ attempt: 1, reason: null })).toBe('Delivery attempt 1 failed');
  });
});

describe('automatic delivery', () => {
  it('never mentions couriers to a grocery store', () => {
    expect(automaticText(true).line + automaticNote(true)).not.toContain('courier');
    expect(automaticText(false).line).toContain('courier');
  });

  it('says who has the order, what it costs the shop, and why nobody took it', () => {
    expect(sendingText(sending({ turn: 'partner' })).line).toBe('Offered to Ruxstar partners nearby.');
    expect(sendingText(sending({ state: 'courier', courier })).line).toBe("Print the label and stick it on the parcel. ₹95 of the shop's share pays for it.");
    expect(sendingText(sending({ state: 'courier', courier: { ...courier, canCancel: false, status: 'In transit' } })).line).toContain('In transit');
    expect(sendingText(sending({ state: 'stuck', why: 'No courier serves this address.' })).line).toContain('No courier serves this address.');
  });

  it('leaves the order to the courier until nobody can take it', () => {
    const order = { status: 'ready' as const, method: 'delivery' as const, delivery: null };
    expect(nextSteps({ ...order, sending: sending({ state: 'courier', courier }) })).toEqual([]);
    expect(nextSteps({ ...order, sending: sending({ state: 'stuck' }) })).toEqual(['out_for_delivery', 'delivered']);
    expect(nextSteps(order)).toEqual(['out_for_delivery', 'delivered']);
  });
});
