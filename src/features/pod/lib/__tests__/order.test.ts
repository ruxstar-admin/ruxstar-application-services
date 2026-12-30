import type { OrderPrice } from '@/types/order';
import { customSizeOf, filesKept, isCustomSize, nextSteps, pagesLine, pickedPages, priceLines, progressOf, readyMovedLine, statusLabel, stepAction, tripActive, vehicleLine } from '../order';

const price = (over: Partial<OrderPrice> = {}): OrderPrice => ({
  units: 2,
  unitPrice: 500,
  extrasPerUnit: 0,
  items: 1000,
  discount: 0,
  coupon: null,
  platformFee: 0,
  delivery: 0,
  deliveryKm: null,
  total: 1000,
  ...over,
});

describe('filesKept', () => {
  const now = Date.parse('2026-11-14T12:00:00Z');
  const daysAgo = (days: number) => new Date(now - days * 24 * 60 * 60_000).toISOString();

  it('keeps files while the order is open, then 7 days after delivery for the customer and 24 hours for the shop', () => {
    for (const who of ['customer', 'shop'] as const) expect(filesKept({ status: 'printing', deliveredAt: null }, who, now)).toBe(true);
    expect(filesKept({ status: 'delivered', deliveredAt: daysAgo(6) }, 'customer', now)).toBe(true);
    expect(filesKept({ status: 'delivered', deliveredAt: daysAgo(8) }, 'customer', now)).toBe(false);
    expect(filesKept({ status: 'delivered', deliveredAt: daysAgo(0.9) }, 'shop', now)).toBe(true);
    expect(filesKept({ status: 'delivered', deliveredAt: daysAgo(1.1) }, 'shop', now)).toBe(false);
  });

  it('drops them once the order is turned down, cancelled or refunded', () => {
    expect(filesKept({ status: 'rejected', deliveredAt: null }, 'customer', now)).toBe(false);
    expect(filesKept({ status: 'cancelled', deliveredAt: null }, 'customer', now)).toBe(false);
    expect(filesKept({ status: 'refunded', deliveredAt: daysAgo(1) }, 'customer', now)).toBe(false);
  });
});

describe('pickup', () => {
  const pickup = { method: 'pickup' as const };

  it('is collected from the shop, never sent out for delivery', () => {
    expect(nextSteps({ status: 'ready', ...pickup })).toEqual(['delivered']);
    expect(stepAction(pickup, 'delivered')).toBe('Mark collected');
    expect(stepAction({}, 'delivered')).toBe('Mark delivered');
  });

  it('says so in the status and the progress list', () => {
    const steps = progressOf({ status: 'ready', timeline: [{ status: 'placed', at: '1' }, { status: 'ready', at: '2' }], ...pickup });
    expect(steps.map((s) => s.label)).toEqual(['Waiting for the shop', 'Accepted', 'Printing', 'Ready to collect', 'Collected']);
    expect(steps.map((s) => s.at)).toEqual(['1', '2', '2', '2', undefined]);
    expect(statusLabel({ status: 'ready' })).toBe('Ready');
    expect(progressOf({ status: 'ready', timeline: [] })).toHaveLength(6);
  });
});

describe('tripActive', () => {
  it('is on while a rider is offered it, has it or is bringing it', () => {
    expect(tripActive({ status: 'offered' })).toBe(true);
    expect(tripActive({ status: 'accepted' })).toBe(true);
    expect(tripActive({ status: 'picked_up' })).toBe(true);
  });

  it('is off once delivered, cancelled, or when the shop delivers itself', () => {
    expect(tripActive({ status: 'delivered' })).toBe(false);
    expect(tripActive({ status: 'cancelled' })).toBe(false);
    expect(tripActive(null)).toBe(false);
    expect(tripActive(undefined)).toBe(false);
  });
});

describe('nextSteps', () => {
  it('lets the shop deliver a ready order itself', () => {
    expect(nextSteps({ status: 'ready', delivery: null })).toEqual(['out_for_delivery', 'delivered']);
  });

  it('leaves the order to the rider while their trip is live', () => {
    const delivery = { status: 'accepted' } as NonNullable<Parameters<typeof nextSteps>[0]['delivery']>;
    expect(nextSteps({ status: 'ready', delivery })).toEqual([]);
  });

  it('hands the order back when the trip was cancelled', () => {
    const delivery = { status: 'cancelled' } as NonNullable<Parameters<typeof nextSteps>[0]['delivery']>;
    expect(nextSteps({ status: 'ready', delivery })).toEqual(['out_for_delivery', 'delivered']);
  });
});

describe('priceLines', () => {
  it('shows the delivery charge with the distance it was priced on', () => {
    expect(priceLines(price({ delivery: 4600, deliveryKm: 5 }), 'per_unit').at(-1)).toEqual({ label: 'Delivery · 5 km', amount: 4600 });
    expect(priceLines(price({ delivery: 3000 }), 'per_unit').at(-1)).toEqual({ label: 'Delivery', amount: 3000 });
  });

  it('tells free delivery in a quote from delivery not known yet', () => {
    expect(priceLines(price({ deliveryKnown: true }), 'per_page').at(-1)).toMatchObject({ label: 'Delivery', text: 'Free' });
    expect(priceLines(price({ deliveryKnown: false }), 'per_page').at(-1)).toMatchObject({ text: 'Depends on your address' });
    expect(priceLines(price({ deliveryKnown: false, delivery: 3000 }), 'per_page').at(-1)).toMatchObject({ text: 'From ₹30, by distance' });
  });

  it('writes out pages and copies', () => {
    expect(pagesLine(10, 2)).toBe('10 pages × 2 copies = 20 pages');
    expect(pagesLine(1, 1)).toBe('1 page × 1 copy = 1 page');
  });

  it('names each option that costs extra, and keeps the old line for older orders', () => {
    const extras = [
      { option: 'paperSize', value: 'A4', price: 100 },
      { option: 'doubleSided', value: 'Double-sided', price: 50 },
    ];
    expect(priceLines(price({ extrasPerUnit: 150, extras }), 'per_page').slice(1)).toEqual([
      { label: 'Paper size A4, ₹1 a page', amount: 200 },
      { label: 'Double-sided, ₹0.50 a page', amount: 100 },
    ]);
    expect(priceLines(price({ extrasPerUnit: 150 }), 'per_page')[1]).toEqual({ label: 'Extras, ₹1.50 each', amount: 300 });
  });

  it('leaves free delivery out', () => {
    expect(priceLines(price(), 'per_unit').some((l) => l.label.startsWith('Delivery'))).toBe(false);
  });
});

describe('pickedPages', () => {
  it('counts each chosen page once, and every page when blank', () => {
    expect(pickedPages('1-3, 5', 5)).toEqual({ count: 4 });
    expect(pickedPages('5,1–3,2', 5)).toEqual({ count: 4 });
    expect(pickedPages(' ', 5)).toEqual({ count: 5 });
  });

  it('says what to fix', () => {
    expect(pickedPages('6', 5).error).toBe('There is no page 6. This file has 5 pages.');
    for (const bad of ['0', '3-1', 'one', '1,,2', '1-']) expect(pickedPages(bad, 5).error).toBe('Type the pages like 1-3, 5.');
  });
});

describe('custom size', () => {
  it('is asked for on Custom and Custom shape only', () => {
    expect(['Custom', 'Custom shape', 'A4', undefined].map(isCustomSize)).toEqual([true, true, false, false]);
  });

  it('needs two plain numbers above zero', () => {
    expect(customSizeOf({ width: '30', height: '29.7', unit: 'cm' })).toEqual({ width: 30, height: 29.7, unit: 'cm' });
    for (const bad of ['', '0', '-5', '1.234', 'abc']) expect(customSizeOf({ width: bad, height: '40', unit: 'in' })).toBeUndefined();
  });
});

describe('vehicleLine', () => {
  it('names the vehicle and its plate', () => {
    expect(vehicleLine({ type: 'scooter', number: 'TS09AB1234' })).toBe('Scooter TS09AB1234');
    expect(vehicleLine({ type: 'bike', number: 'KA01X9999' })).toBe('Bike KA01X9999');
  });
});

describe('readyMovedLine', () => {
  it('names the date first promised and why, only once the shop moved it', () => {
    expect(readyMovedLine({ readyMoved: { from: '2027-01-02T06:00:00.000Z', reason: 'Waiting for paper', at: '2027-01-01T06:00:00.000Z' } })).toMatch(/^Moved from .*2.*: Waiting for paper$/);
    expect(readyMovedLine({ readyMoved: null })).toBeNull();
    expect(readyMovedLine({})).toBeNull();
  });
});
