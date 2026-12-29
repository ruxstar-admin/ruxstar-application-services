import { cleanAddress, editAddress } from '@/features/pod/lib/address';

const address = { name: 'Asha', phone: '9876501234', line: 'Block C', city: 'Hyderabad', pincode: '500084', point: { lat: 17.4, lng: 78.4 } };

describe('delivery address', () => {
  it("drops an earlier order's pin when the place changes, so the new address is looked up", () => {
    expect(editAddress(address, 'landmark', 'North gate', false)).toEqual({ ...address, landmark: 'North gate', point: null });
    expect(editAddress(address, 'pincode', '500-0811', false)).toEqual({ ...address, pincode: '500081', point: null });
  });

  it('keeps the pin set on this screen, and for a change of name or phone', () => {
    expect(editAddress(address, 'line', 'Block D', true).point).toEqual(address.point);
    expect(editAddress(address, 'phone', '98765 01235', false)).toEqual({ ...address, phone: '9876501235' });
  });

  it('sends a trimmed gate, or none', () => {
    expect(cleanAddress({ ...address, landmark: ' North gate ' }).landmark).toBe('North gate');
    expect(cleanAddress({ ...address, landmark: '  ' }).landmark).toBeUndefined();
  });
});
