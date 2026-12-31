import { TOPICS, occupancyText } from '../complaints';

describe('complaints and occupancy', () => {
  it('offers every topic the server takes', () => {
    expect(TOPICS.map((t) => t.key)).toEqual(['water', 'electricity', 'cleaning', 'food', 'internet', 'repairs', 'safety', 'other']);
  });

  it('says how full a day was, and never divides by nothing', () => {
    expect(occupancyText({ slots: 40, booked: 12 })).toBe('12 of 40 slots booked · 30%');
    expect(occupancyText({ slots: 3, booked: 0 })).toBe('0 of 3 slots booked · 0%');
    expect(occupancyText({ slots: 0, booked: 0 })).toBe('Closed');
  });
});
