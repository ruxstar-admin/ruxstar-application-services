import { keepTyped, numberError } from '../numbers';

describe('numberError', () => {
  it('keeps a fraction and a minus as invalid instead of dropping those characters', () => {
    expect(keepTyped('1.5')).toBe('1.5');
    expect(keepTyped('-5')).toBe('-5');
    expect(numberError('1.5', 'whole', { min: 1 })).toBe('Enter a whole number');
    expect(numberError('-5', 'whole', { min: 1 })).toBe('Enter a whole number');
    expect(numberError('1', 'whole', { min: 1, max: 10_000 })).toBeUndefined();
    expect(numberError('15', 'whole', { min: 1, max: 10_000 })).toBeUndefined();
    expect(numberError('-5', 'rupees')).toBe('Enter a price of ₹0 or more');
    expect(numberError('1.50', 'rupees', { min: 0.01 })).toBeUndefined();
    expect(numberError('1.5', 'rupees', { min: 0.01 })).toBeUndefined();
  });
});
