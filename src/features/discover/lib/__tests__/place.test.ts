import { readPlace } from '../place';

describe('where to browse', () => {
  it('tells a city from a PIN code', () => {
    expect(readPlace('  Hyderabad ')).toEqual({ city: 'Hyderabad' });
    expect(readPlace('New  Delhi')).toEqual({ city: 'New Delhi' });
    expect(readPlace('500 081')).toEqual({ pincode: '500081' });
    expect(readPlace('520001')).toEqual({ pincode: '520001' });
  });

  it('refuses what is neither', () => {
    for (const text of ['', 'H', '50008', '050008', '5000811', '500081 Hyd']) expect(readPlace(text)).toBeNull();
  });
});
