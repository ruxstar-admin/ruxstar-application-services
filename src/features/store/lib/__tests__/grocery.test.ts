import type { DeliverySlot } from '@/types/grocery';
import type { StoreRefund } from '@/types/store';
import {
  categoryLabel,
  cutoffText,
  dateText,
  deliveryTimesText,
  indiaDate,
  leftText,
  lineRefunds,
  minOrderGap,
  minOrderText,
  packLabel,
  returnableLines,
  sentence,
  slotOpen,
  slotText,
  slotsByDate,
  unavailableSplit,
} from '../grocery';

/** Thursday 24 Dec 2026, noon in India. */
const NOON = Date.parse('2026-12-24T06:30:00Z');

const slot = (over: Partial<DeliverySlot> = {}): DeliverySlot => ({
  slotId: 's1',
  date: '2026-12-24',
  start: '18:00',
  end: '20:00',
  startAt: '2026-12-24T12:30:00Z',
  endAt: '2026-12-24T14:30:00Z',
  closesAt: '2026-12-24T11:30:00Z',
  left: 5,
  ...over,
});

describe('packLabel', () => {
  it('names packs the way the API does', () => {
    expect(packLabel(500, 'g')).toBe('500 g');
    expect(packLabel(1, 'kg')).toBe('1 kg');
    expect(packLabel(1.5, 'l')).toBe('1.5 L');
    expect(packLabel(250, 'ml')).toBe('250 ml');
    expect(packLabel(6, 'pc')).toBe('Pack of 6');
    expect(packLabel(1, 'pc')).toBe('1 piece');
    expect(packLabel(0.3333333, 'kg')).toBe('0.333 kg');
  });
});

describe('sentence', () => {
  it('ends a reason with one full stop', () => {
    expect(sentence('Not available: Milk 1 L. ')).toBe('Not available: Milk 1 L.');
    expect(sentence(' Out of stock')).toBe('Out of stock.');
    expect(sentence('Sorry!')).toBe('Sorry!');
  });
});

describe('categoryLabel', () => {
  it('uses the list, falling back to the key', () => {
    expect(categoryLabel([{ key: 'fruits', label: 'Fruits' }], 'fruits')).toBe('Fruits');
    expect(categoryLabel(undefined, 'dairy_eggs')).toBe('dairy eggs');
  });
});

describe('dates and slots', () => {
  it('works out the date in India', () => {
    expect(indiaDate(NOON)).toBe('2026-12-24');
    expect(indiaDate(Date.parse('2026-12-24T19:00:00Z'))).toBe('2026-12-25');
  });

  it('says today, tomorrow or the day', () => {
    expect(dateText('2026-12-24', NOON)).toBe('Today');
    expect(dateText('2026-12-25', NOON)).toBe('Tomorrow');
    expect(dateText('2026-12-26', NOON)).toBe('Sat 26 Dec');
  });

  it('describes an order’s slot', () => {
    expect(slotText(null, NOON)).toBeNull();
    expect(slotText(undefined, NOON)).toBeNull();
    expect(slotText({ kind: 'asap' }, NOON)).toBe('As soon as possible');
    const s = slot();
    expect(slotText({ kind: 'slot', slotId: s.slotId, date: s.date, start: s.start, end: s.end, startAt: s.startAt, endAt: s.endAt }, NOON)).toBe('Today, 6–8 pm');
    expect(slotText({ kind: 'slot', slotId: 's2', date: '2026-12-25', start: '11:00', end: '13:00', startAt: '', endAt: '' }, NOON)).toBe('Tomorrow, 11 am–1 pm');
  });

  it('opens a slot while it has room and hasn’t closed', () => {
    expect(slotOpen(slot(), NOON)).toBe(true);
    expect(slotOpen(slot({ left: 0 }), NOON)).toBe(false);
    expect(slotOpen(slot({ closesAt: '2026-12-24T06:00:00Z' }), NOON)).toBe(false);
  });

  it('warns when a slot is nearly full', () => {
    expect(leftText(slot({ left: 0 }))).toBe('Full');
    expect(leftText(slot({ left: 2 }))).toBe('2 left');
    expect(leftText(slot({ left: 4 }))).toBeNull();
  });

  it('groups slots by date in the order sent', () => {
    const days = slotsByDate([slot({ slotId: 'a' }), slot({ slotId: 'b', date: '2026-12-25' }), slot({ slotId: 'c' })]);
    expect(days.map((d) => [d.date, d.slots.map((s) => s.slotId)])).toEqual([
      ['2026-12-24', ['a', 'c']],
      ['2026-12-25', ['b']],
    ]);
  });

  it('describes the cutoff', () => {
    expect(cutoffText(0)).toBe('Slots can be picked until they start');
    expect(cutoffText(60)).toBe('Slots close 1 hour before they start');
    expect(cutoffText(120)).toBe('Slots close 2 hours before they start');
    expect(cutoffText(45)).toBe('Slots close 45 minutes before they start');
  });

  it('sums up delivery times for the store page', () => {
    const hours = { from: '08:00', to: '21:00' };
    expect(deliveryTimesText({ asap: true, asapNow: true, hours, slots: 4 })).toEqual({
      title: 'Pick a delivery slot, or as soon as possible',
      detail: 'As soon as possible 8 am–9 pm, open now',
    });
    expect(deliveryTimesText({ asap: false, asapNow: false, hours, slots: 4 })).toEqual({ title: 'Pick a delivery slot at checkout', detail: null });
    expect(deliveryTimesText({ asap: true, asapNow: false, hours, slots: 0 })).toEqual({ title: 'Delivered as soon as possible', detail: 'As soon as possible 8 am–9 pm' });
    expect(deliveryTimesText({ asap: false, asapNow: false, hours, slots: 0 }).title).toBe('No delivery times set yet');
  });
});

describe('minimum order', () => {
  it('says how much is left to add', () => {
    expect(minOrderGap(38000, 50000)).toBe(12000);
    expect(minOrderGap(60000, 50000)).toBe(0);
    expect(minOrderText('Fresh Mart', 38000, 50000)).toBe('Add ₹120 more to order. Fresh Mart’s smallest order is ₹500.');
  });
});

describe('unavailable lines and returns', () => {
  const lines = [
    { id: 'a', title: 'Rice 5 kg', total: 40000, perishable: false, unavailable: false },
    { id: 'b', title: 'Milk 1 L', total: 6000, perishable: true, unavailable: false },
    { id: 'c', title: 'Atta 1 kg', total: 4000, perishable: false, unavailable: true },
  ];

  it('only offers lines that can go back', () => {
    expect(returnableLines(lines).map((l) => l.id)).toEqual(['a']);
    const shopLines: { id: string; perishable?: boolean; unavailable?: boolean }[] = [{ id: 'x' }];
    expect(returnableLines(shopLines).map((l) => l.id)).toEqual(['x']);
  });

  it('names the lines each refund covers', () => {
    const refunds: StoreRefund[] = [
      { kind: 'line', lineIds: ['c'], amount: 4000, reason: null, status: 'done', at: '2026-12-24T07:00:00Z' },
      { kind: 'return', amount: 1000, reason: null, status: 'pending', at: '2026-12-24T08:00:00Z' },
    ];
    expect(lineRefunds({ lines, refunds }).map((r) => [r.amount, r.titles])).toEqual([[4000, ['Atta 1 kg']]]);
  });

  it('refunds lines less their part of the offer', () => {
    const o = { lines, price: { items: 50000, discount: 5000, total: 52000 }, refunded: 4000 };
    expect(unavailableSplit(o, ['b'])).toEqual({ amount: 5400, whole: false });
  });

  it('refunds the rest of what was paid when every line left goes', () => {
    const o = { lines, price: { items: 50000, discount: 5000, total: 52000 }, refunded: 4000 };
    expect(unavailableSplit(o, ['a', 'b'])).toEqual({ amount: 48000, whole: true });
  });

  it('copes with no items', () => {
    expect(unavailableSplit({ lines: [], price: { items: 0, discount: 0, total: 0 }, refunded: 0 }, [])).toEqual({ amount: 0, whole: false });
  });
});
