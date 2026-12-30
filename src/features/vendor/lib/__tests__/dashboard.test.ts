import { dueText, highlightText, stockText, whenText } from '../dashboard';

/** 11:30 pm on 30 December in India. */
const NOW = new Date('2026-12-30T18:00:00Z');
const plain = (text: string | null) => text?.replace(/\u202f/g, ' ').toLowerCase();

describe('dashboard words', () => {
  it('names days in India time, across midnight', () => {
    expect(plain(whenText('2026-12-30', '2026-12-30T18:15:00Z', NOW))).toBe('today, 11:45 pm');
    expect(plain(whenText('2026-12-31', '2026-12-30T19:00:00Z', NOW))).toBe('tomorrow, 12:30 am');
    expect(whenText('2026-12-31', null, NOW)).toBe('Tomorrow');
    expect(whenText('2027-01-02', null, NOW)).toMatch(/^Sat,? 2 Jan$/);
  });

  it('says when something is due, and when it is late', () => {
    expect(plain(dueText({ dueAt: '2026-12-30T18:15:00Z', overdue: false }, NOW))).toBe('by today, 11:45 pm');
    expect(plain(dueText({ dueAt: '2026-12-30T12:30:00Z', overdue: true }, NOW))).toBe('overdue since today, 6:00 pm');
    expect(dueText({ dueAt: null, overdue: false }, NOW)).toBeNull();
  });

  it('names the first few items and counts the rest', () => {
    expect(stockText({ count: 5, items: [{ product: 'T-shirt', variant: 'M' }, { product: 'Mug', variant: null }] })).toBe('T-shirt (M), Mug and 3 more');
    expect(stockText({ count: 1, items: [{ product: 'Mug', variant: null }] })).toBe('Mug');
    expect(highlightText({ value: 12, of: 40 })).toBe('12 of 40');
    expect(highlightText({ value: 3, of: null })).toBe('3');
  });
});
