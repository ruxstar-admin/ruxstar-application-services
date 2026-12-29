import { acceptWithin, newOrderTitle } from '../new-orders';

const NOW = Date.parse('2026-12-29T10:00:00Z');

describe('new orders', () => {
  it('counts down to when the order is cancelled', () => {
    expect(acceptWithin('2026-12-29T15:12:30Z', NOW)).toBe('Accept within 5 h 12 min');
    expect(acceptWithin('2026-12-29T10:09:00Z', NOW)).toBe('Accept within 9 min');
    expect(acceptWithin('2026-12-29T10:00:30Z', NOW)).toBe('Accept it now, or it’s cancelled and refunded');
  });

  it('names the first order and counts the rest', () => {
    expect(newOrderTitle({ orderNo: 12, shop: 'Rao Prints' }, 1)).toBe('New order #12 · Rao Prints');
    expect(newOrderTitle({ orderNo: 12, shop: 'Rao Prints' }, 3)).toBe('New order #12 · Rao Prints and 2 more');
  });
});
