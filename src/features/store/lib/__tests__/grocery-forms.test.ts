import type { Variant } from '@/types/store';
import {
  addSlot,
  copyDay,
  deliveryTimesBody,
  deliveryTimesProblem,
  newPackRow,
  packName,
  packRowsOf,
  packsChanged,
  packsOf,
  packsProblem,
  slotDraftsOf,
  slotsBody,
  slotsProblem,
  type DeliveryTimesDraft,
  type PackRow,
  type SlotDraft,
} from '../grocery-forms';

const slot = (day: number, start: string, end: string, capacity = '10', id?: string): SlotDraft => ({ key: id ?? `${day}${start}`, id, day, start, end, capacity });

describe('addSlot', () => {
  it('starts a day at 9 for two hours', () => {
    const [added] = addSlot([], 2);
    expect(added).toMatchObject({ day: 2, start: '09:00', end: '11:00', capacity: '10' });
  });

  it('follows the day’s last slot, taking as many orders, and wraps past midnight', () => {
    expect(addSlot([slot(1, '09:00', '11:00', '25')], 1).at(-1)).toMatchObject({ start: '11:00', end: '13:00', capacity: '25' });
    expect(addSlot([slot(1, '21:00', '23:00')], 1).at(-1)).toMatchObject({ start: '23:00', end: '01:00' });
  });

  it('gives every new slot its own key', () => {
    const one = addSlot([], 1);
    const two = addSlot(one, 1);
    expect(two[0]!.key).not.toBe(two[1]!.key);
  });
});

describe('copyDay', () => {
  it('puts one day’s slots on every day, keeping saved slots with the same times', () => {
    const drafts = [slot(1, '09:00', '11:00', '10', 's1'), slot(3, '09:00', '11:00', '5', 's3'), slot(3, '18:00', '20:00', '5', 's3b')];
    const week = copyDay(drafts, 1);
    expect(week).toHaveLength(7);
    expect(week.every((d) => d.start === '09:00' && d.end === '11:00' && d.capacity === '10')).toBe(true);
    expect(week.find((d) => d.day === 3)?.id).toBe('s3');
    expect(week.find((d) => d.day === 4)?.id).toBeUndefined();
    expect(week.map((d) => d.day)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('slotsProblem', () => {
  it('passes a good week, including a slot past midnight', () => {
    expect(slotsProblem([slot(1, '09:00', '11:00'), slot(1, '11:00', '13:00'), slot(1, '22:00', '01:00')], 10)).toBeNull();
  });

  it('caps the week', () => {
    expect(slotsProblem([slot(1, '09:00', '11:00'), slot(2, '09:00', '11:00')], 1)).toBe('Ruxstar allows up to 1 delivery slots in a week.');
  });

  it('needs an end that isn’t the start', () => {
    expect(slotsProblem([slot(1, '09:00', '09:00')], 10)).toBe('Monday 09:00: a slot ends after it starts.');
  });

  it('takes 1 to 500 orders', () => {
    const msg = 'Tuesday 09:00: take 1 to 500 orders in a slot.';
    expect(slotsProblem([slot(2, '09:00', '11:00', '0')], 10)).toBe(msg);
    expect(slotsProblem([slot(2, '09:00', '11:00', '501')], 10)).toBe(msg);
    expect(slotsProblem([slot(2, '09:00', '11:00', '2.5')], 10)).toBe(msg);
    expect(slotsProblem([slot(2, '09:00', '11:00', '')], 10)).toBe(msg);
  });

  it('finds slots that overlap on the same day, including past midnight', () => {
    expect(slotsProblem([slot(1, '09:00', '11:00'), slot(1, '10:00', '12:00')], 10)).toBe('Two Monday slots overlap: 09:00–11:00 and 10:00–12:00.');
    expect(slotsProblem([slot(5, '22:00', '02:00'), slot(5, '23:00', '23:30')], 10)).toBe('Two Friday slots overlap: 22:00–02:00 and 23:00–23:30.');
    expect(slotsProblem([slot(1, '09:00', '11:00'), slot(2, '10:00', '12:00')], 10)).toBeNull();
  });
});

describe('slotsBody', () => {
  it('sorts the week and keeps saved ids', () => {
    expect(slotsBody([slot(2, '09:00', '11:00', '5'), slot(1, '18:00', '20:00', '8', 's1'), slot(1, '09:00', '11:00', '3')])).toEqual([
      { day: 1, start: '09:00', end: '11:00', capacity: 3 },
      { id: 's1', day: 1, start: '18:00', end: '20:00', capacity: 8 },
      { day: 2, start: '09:00', end: '11:00', capacity: 5 },
    ]);
  });

  it('round-trips saved slots', () => {
    const saved = [{ id: 'a', day: 0, start: '07:00', end: '09:00', capacity: 12 }];
    expect(slotsBody(slotDraftsOf(saved))).toEqual(saved);
  });
});

describe('deliveryTimesProblem', () => {
  const draft: DeliveryTimesDraft = { asap: true, hours: { from: '08:00', to: '22:00' }, cutoffMinutes: 60, slots: [] };

  it('needs ASAP hours that end after they start', () => {
    expect(deliveryTimesProblem({ ...draft, hours: { from: '08:00', to: '08:00' } }, true, 10)).toBe('As soon as possible hours end after they start.');
  });

  it('needs a way to pick a time when the store delivers', () => {
    expect(deliveryTimesProblem({ ...draft, asap: false }, true, 10)).toBe('Add delivery slots or take orders as soon as possible, so customers can pick a time.');
    expect(deliveryTimesProblem({ ...draft, asap: false }, false, 10)).toBeNull();
    expect(deliveryTimesProblem({ ...draft, asap: false, slots: [slot(1, '09:00', '11:00')] }, true, 10)).toBeNull();
  });

  it('checks the slots too', () => {
    expect(deliveryTimesProblem({ ...draft, slots: [slot(1, '09:00', '09:00')] }, true, 10)).toBe('Monday 09:00: a slot ends after it starts.');
  });

  it('sends the times as the API takes them', () => {
    expect(deliveryTimesBody({ ...draft, slots: [slot(1, '09:00', '11:00', '4')] })).toEqual({
      asap: true,
      hours: { from: '08:00', to: '22:00' },
      cutoffMinutes: 60,
      slots: [{ day: 1, start: '09:00', end: '11:00', capacity: 4 }],
    });
  });
});

const pack = (quantity: string, unit: PackRow['unit'], price = '45', extra: Partial<PackRow> = {}): PackRow => ({
  key: `${quantity}${unit}`,
  values: [],
  on: true,
  price,
  mrp: '',
  stock: '10',
  sku: '',
  quantity,
  unit,
  ...extra,
});

describe('packName', () => {
  it('names a pack once its size is typed', () => {
    expect(packName({ quantity: '500', unit: 'g' })).toBe('500 g');
    expect(packName({ quantity: '6', unit: 'pc' })).toBe('Pack of 6');
    expect(packName({ quantity: '', unit: 'g' })).toBe('New pack');
    expect(packName({ quantity: '0', unit: 'kg' })).toBe('New pack');
    expect(packName({ quantity: 'abc', unit: 'kg' })).toBe('New pack');
  });
});

describe('packRowsOf', () => {
  it('starts a new product with one empty pack', () => {
    const rows = packRowsOf(null);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ quantity: '', unit: 'g', price: '', on: true });
  });

  it('reads saved packs', () => {
    const variants: Variant[] = [{ id: 'v1', values: ['1 kg'], price: 12000, mrp: 15000, stock: 4, sku: 'RICE1', pack: { quantity: 1, unit: 'kg', label: '1 kg' } }];
    expect(packRowsOf({ variants })).toEqual([{ key: 'v1', values: [], on: true, price: '120', mrp: '150', stock: '4', sku: 'RICE1', quantity: '1', unit: 'kg' }]);
  });

  it('copies the unit to a new pack', () => {
    expect(newPackRow({ unit: 'ml' }).unit).toBe('ml');
  });
});

describe('packsProblem', () => {
  it('passes good packs', () => {
    expect(packsProblem([pack('500', 'g'), pack('1', 'kg', '85')], 6)).toBeNull();
  });

  it('needs one to the most allowed', () => {
    expect(packsProblem([], 6)).toBe('Add at least one pack size.');
    expect(packsProblem([pack('1', 'kg'), pack('2', 'kg')], 1)).toBe('Up to 1 pack sizes.');
  });

  it('needs a size, and whole pieces', () => {
    expect(packsProblem([pack('500', 'g'), pack('', 'g')], 6)).toBe('Pack 2: enter its size, like 500 g or a pack of 6.');
    expect(packsProblem([pack('200000', 'g')], 6)).toBe('Pack 1: enter its size, like 500 g or a pack of 6.');
    expect(packsProblem([pack('1.5', 'pc')], 6)).toBe('Pack 1: a pack of pieces is a whole number.');
  });

  it('takes each size once', () => {
    expect(packsProblem([pack('1', 'kg'), pack('1', 'kg', '50')], 6)).toBe('Two packs are 1 kg. Each size once.');
  });

  it('checks prices like the variant table, named by the pack', () => {
    expect(packsProblem([pack('500', 'g', '0')], 6)).toBe('500 g: enter a price from ₹1 to ₹1,00,000.');
  });
});

describe('packsOf and packsChanged', () => {
  const saved: Variant[] = [{ id: 'v1', values: ['500 g'], price: 4500, mrp: null, stock: 10, sku: null, pack: { quantity: 500, unit: 'g', label: '500 g' } }];

  it('sends packs with their sizes', () => {
    expect(packsOf([pack('500', 'g')])).toEqual([{ price: 4500, mrp: null, stock: 10, sku: null, quantity: 500, unit: 'g' }]);
  });

  it('knows when the packs differ from the saved product', () => {
    expect(packsChanged({ variants: saved }, [pack('500', 'g')])).toBe(false);
    expect(packsChanged({ variants: saved }, [pack('500', 'g', '46')])).toBe(true);
    expect(packsChanged({ variants: saved }, [pack('1', 'kg')])).toBe(true);
    expect(packsChanged({ variants: saved }, [pack('500', 'g', '45', { stock: '9' })])).toBe(true);
    expect(packsChanged({ variants: saved }, [pack('500', 'g'), pack('1', 'kg')])).toBe(true);
  });
});
