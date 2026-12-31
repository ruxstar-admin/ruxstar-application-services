import { profileOf } from '@/features/vendor/lib/business-form';
import type { Business } from '@/types/business';
import { correctionErrors, correctionOf } from '../correct-business';

const shop = {
  name: 'Asha Prints',
  phone: '9000000001',
  description: null,
  location: { state: 'Telangana', city: 'Hyderabad', doorNo: '4', building: null, street: null, area: null, pincode: '500081', point: { lat: 17.4, lng: 78.4 } },
  pod: { serveAll: false, cities: ['hyderabad'] },
} as unknown as Business;

describe("correcting a business's details", () => {
  it('sends only what changed, and never the old map point', () => {
    const values = profileOf(shop);
    expect(correctionOf(shop, values, false, 'Hyderabad')).toEqual({});
    expect(correctionOf(shop, { ...values, phone: '9000000002' }, false, 'Hyderabad')).toEqual({ phone: '9000000002' });
    const moved = correctionOf(shop, { ...values, doorNo: '9' }, true, 'Hyderabad, Pune');
    expect(moved).toMatchObject({ location: { doorNo: '9', city: 'Hyderabad' }, serveAll: true, cities: ['hyderabad', 'pune'] });
    expect(moved.location).not.toHaveProperty('point');
  });

  it('checks the phone and address, not the name', () => {
    expect(correctionErrors({ ...profileOf(shop), name: '' })).toEqual({});
    expect(Object.keys(correctionErrors({ ...profileOf(shop), phone: '12', city: '' })).sort()).toEqual(['city', 'phone']);
  });
});
