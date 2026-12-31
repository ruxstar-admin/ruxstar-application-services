import { leftLine, moneyBody, moneyLine } from '../budget';

describe('club budget', () => {
  it('says what is left, or how far over the club is', () => {
    expect(leftLine({ left: 30_000_00 })).toEqual({ label: 'Left', amount: '₹30,000' });
    expect(leftLine({ left: 0 })).toEqual({ label: 'Left', amount: '₹0' });
    expect(leftLine({ left: -200_00 })).toEqual({ label: 'Over the budget', amount: '₹200' });
  });

  it('marks money given and money spent', () => {
    expect(moneyLine({ kind: 'budget', amount: 5_000_00 })).toBe('+₹5,000');
    expect(moneyLine({ kind: 'spent', amount: 125_50 })).toBe('−₹125.50');
  });

  it('sends a line only with at least ₹1 and what it is for', () => {
    expect(moneyBody('spent', '250.5', ' Banners ')).toEqual({ kind: 'spent', amount: 250_50, note: 'Banners' });
    expect(moneyBody('spent', '0.50', 'Banners')).toBeNull();
    expect(moneyBody('spent', '', 'Banners')).toBeNull();
    expect(moneyBody('budget', '500', ' a ')).toBeNull();
  });
});
